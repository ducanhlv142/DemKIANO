var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
/** The library's module worker: OpenCV.js, the models and the reading all live here, off the page's thread. */
import { loadCv, setCvLoader } from './homr/cv.js';
import { createSession, setOrt } from './homr/onnx.js';
import { countPages, drawPages } from './pages.js';
import { createReading } from './reading.js';
const scope = self;
/**
 * onnxruntime-web reserves 4 GB of addresses for its shared memory, which a phone may refuse outright. Reading a page
 * takes 0.3 GB, so 1 GB is enough.
 */
const MOST_PAGES = 16384;
const NativeMemory = WebAssembly.Memory;
WebAssembly.Memory = new Proxy(NativeMemory, {
    construct: (target, [descriptor]) => new target((descriptor.maximum ?? 0) > MOST_PAGES ? { ...descriptor, maximum: MOST_PAGES } : descriptor),
});
setCvLoader(async () => {
    // dist/opencv.js is OpenCV.js wrapped as an ES module by scripts/build.ts. Bundlers copy it as an asset from this
    // new URL(), instead of converting its CommonJS export, a promise, into an object that only looks like one.
    const url = new URL('./opencv.js', import.meta.url).href;
    const { load } = await import(/* webpackIgnore: true */ /* @vite-ignore */ __rewriteRelativeImportExtension(url));
    return load();
});
/** All cores up to four; beyond that half of them, up to eight, since a core often counts as two. */
const threadsFor = (cores) => Math.max(Math.min(4, cores), Math.min(8, cores >> 1));
let providers = 'auto';
let assets = '';
let timings = false;
let threads = Number.POSITIVE_INFINITY;
async function hasGraphicsCard() {
    if (providers === 'wasm')
        return false;
    const gpu = navigator.gpu;
    return Boolean(await gpu?.requestAdapter().catch(() => null));
}
/**
 * Starts onnxruntime-web once, and says whether it uses the graphics card. The build with WebGPU takes about 200 MB
 * more memory in WebKit, used or not, so it is only loaded where there is a graphics card to use.
 */
let runtime;
const startRuntime = () => {
    runtime ??= (async () => {
        const usesGpu = await hasGraphicsCard();
        const ort = await (usesGpu ? import('onnxruntime-web/webgpu') : import('onnxruntime-web/wasm'));
        // onnxruntime-web reports where it placed each node as a warning; only errors are worth the page's console.
        ort.env.logLevel = 'error';
        // Threads need the page to be cross-origin isolated; without it, onnxruntime-web uses one.
        ort.env.wasm.numThreads = crossOriginIsolated ? Math.min(threads, threadsFor(navigator.hardwareConcurrency || 1))
            : 1;
        setOrt(ort);
        return usesGpu;
    })();
    return runtime;
};
/** Segmentation and the encoder run on the graphics card where there is one; the decoder is faster on WebAssembly. */
const providersFor = async (name) => (await startRuntime()) && (name === 'segmentation' || name === 'encoder') ? ['webgpu', 'wasm'] : ['wasm'];
const reading = createReading({
    post: (message, transfer) => scope.postMessage(message, transfer),
    createSession: async (name, bytes) => createSession(bytes, await providersFor(name)),
    drawPages: (files) => drawPages(files, { assets }),
    countPages: (files) => countPages(files, { assets }),
    timings: () => timings,
});
/** The models asked for with `need`, until their bytes come. */
const asked = new Map();
scope.addEventListener('message', async ({ data }) => {
    const id = data.type === 'read' ? data.id : null;
    try {
        if (data.type === 'init') {
            ({ providers, assets, timings, threads = threads } = data);
        }
        else if (data.type === 'lazy') {
            reading.useLazily((name) => new Promise((resolve) => {
                asked.set(name, resolve);
                scope.postMessage({ type: 'need', name });
            }));
        }
        else if (data.type === 'model' && asked.has(data.name)) {
            asked.get(data.name)(data);
            asked.delete(data.name);
        }
        else if (data.type === 'model') {
            await reading.loadModel(data.name, data.sha256, data.bytes);
            scope.postMessage({ type: 'loaded', name: data.name });
        }
        else if (data.type === 'read')
            await reading.read(data.id, data.files);
        else if (data.type === 'smoke') {
            await loadCv();
            await startRuntime();
            const session = await createSession(new Uint8Array(data.model), ['wasm']);
            await session.release();
            scope.postMessage({ type: 'smoke', cv: true, session: true });
        }
        else if (data.type === 'pages') {
            const pages = [];
            for await (const { file, page, image, scaledFrom } of drawPages(data.files, { assets: data.assets }))
                pages.push({ file, page, width: image.width, height: image.height, scaledFrom, data: image.data });
            scope.postMessage({ type: 'pages', pages }, pages.map((p) => p.data.buffer));
        }
    }
    catch (error) {
        reading.reportError(error, id);
    }
});
