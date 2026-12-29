/**
 * What a worker of homr-web does with the messages it is sent: loads the models and reads files. A web worker and a
 * Node thread both call this, each saying how pages are drawn, how a session is made and how a message is sent.
 */
import { ReadError } from './errors.js';
import { loadCv } from './homr/cv.js';
import { stripsOf } from './homr/layout.js';
import { lazyModels, MODEL_NAMES, modelsFromSessions } from './homr/models.js';
import { freeBuffer } from './homr/onnx.js';
import { NoStaffDetectedError, runHomr } from './homr/processImage.js';
import { serialize } from './homr/xml.js';
import { LIMITS } from './pages.js';
/** Below this staff space, in the page's own pixels, the page is likely too small to read well (150 dpi gives 10). */
const LOW_RESOLUTION = 10;
/** Errors from WebAssembly that mean memory ran out, which a phone may meet. */
const OUT_OF_MEMORY = /out of memory|memory access out of bounds|allocation failed|failed to allocate|Array buffer allocation/i;
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
export function createReading(host) {
    const sessions = {};
    let models;
    async function sessionFrom(name, sha256, bytes) {
        // A stale cache or an error page from a proxy would otherwise fail later, in a confusing way.
        if (hex(await crypto.subtle.digest('SHA-256', bytes)) !== sha256)
            throw new ReadError('model', `The ${name} model is not the expected one`);
        try {
            return await host.createSession(name, new Uint8Array(bytes));
        }
        catch (error) {
            const message = error.message;
            throw new ReadError(OUT_OF_MEMORY.test(message) ? 'memory' : 'model', `The ${name} model can't be started: ${message}`);
        }
        finally {
            // The session has a copy of its own. Left to itself, WebKit keeps all the models' bytes, 175 MB, while it reads.
            freeBuffer(bytes);
        }
    }
    /** Instead of loadModel for each: asks for a model's bytes when a page needs it, and lets go of it after. */
    function useLazily(bytesOf) {
        models = lazyModels(async (name) => {
            const { sha256, bytes } = await bytesOf(name);
            return sessionFrom(name, sha256, bytes);
        });
    }
    async function loadModel(name, sha256, bytes) {
        sessions[name] = await sessionFrom(name, sha256, bytes);
        if (MODEL_NAMES.every((n) => sessions[n]))
            models = modelsFromSessions(sessions);
    }
    async function read(id, files) {
        if (!models)
            throw new ReadError('model', 'The models are not loaded');
        await loadCv();
        // The limits come first: counting the pages of a PDF reads all of it.
        if (files.length > LIMITS.pages)
            throw new ReadError('too-large', `More than ${LIMITS.pages} pages`);
        for (const [index, blob] of files.entries())
            if (blob.size > LIMITS.fileBytes)
                throw new ReadError('too-large', `File ${index + 1} is larger than 200 MB`);
        const total = await host.countPages(files);
        if (total > LIMITS.pages)
            throw new ReadError('too-large', `More than ${LIMITS.pages} pages`);
        const drawn = [];
        const pages = [];
        const layout = [];
        const warnings = [];
        /** The page being read: only one is kept, for cutting out its strips once its lines are known. */
        let current;
        async function* images() {
            for await (const { file, page, image, scaledFrom, text = [] } of host.drawPages(files)) {
                drawn.push({ file, page, text });
                current = image;
                if (scaledFrom)
                    warnings.push({ kind: 'scaled-down', file, page, from: scaledFrom, to: [image.width, image.height] });
                yield image;
            }
        }
        let xml;
        try {
            xml = await runHomr(images(), models, {
                onPage: (index, seconds, { staves, staffSpace, stages, lines, quarters }) => {
                    const { file, page, text } = drawn[index];
                    pages.push({ file, page, staves, seconds, ...(host.timings() ? { stages } : {}) });
                    // Pictures and scans have no words: the strips where headings may be are read by the page instead.
                    const strips = staves > 0 && !text.length && current ? stripsOf(current, lines) : undefined;
                    current = undefined;
                    if (staves > 0)
                        layout.push({ file, page, lines, text, ...(strips && { strips }) });
                    if (staves === 0)
                        warnings.push({ kind: 'empty-page', file, page });
                    else if (staffSpace < LOW_RESOLUTION)
                        warnings.push({ kind: 'low-resolution', file, page, staffSpace });
                    host.post({ type: 'progress', id, step: 'pages', done: index + 1, total, quarters });
                },
            });
        }
        catch (error) {
            if (error instanceof NoStaffDetectedError)
                throw new ReadError('no-music', 'No staffs were found on any page');
            throw error;
        }
        host.post({ type: 'result', id, result: { musicXml: serialize(xml, { declaration: true }), pages, warnings, layout } }, layout.flatMap(({ strips = [] }) => strips.map(({ data }) => data.buffer)));
    }
    /** Tells the other side that a message failed, with the kind of failure where it is known. */
    function reportError(error, id) {
        const message = error instanceof Error ? error.message : String(error);
        if (error instanceof ReadError)
            host.post({ type: 'error', id, message, kind: error.kind, page: error.page });
        else if (OUT_OF_MEMORY.test(message))
            host.post({ type: 'error', id, message, kind: 'memory' });
        else
            host.post({ type: 'error', id, message });
    }
    return { loadModel, useLazily, read, reportError };
}
