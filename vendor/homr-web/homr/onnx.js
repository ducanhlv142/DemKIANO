let ort;
/**
 * Sets the onnxruntime-web build in use: the plain one in Node's tests, the WebGPU one in the worker. Its WebGPU
 * build fetches its WebAssembly file by URL, which Node can't.
 */
export function setOrt(module) {
    ort = module;
}
function runtime() {
    if (!ort)
        throw new Error('No onnxruntime-web: call setOrt first');
    return ort;
}
/**
 * Gives back a tensor's memory at once. WebKit lets large buffers pile up for gigabytes before it collects them, which
 * makes iPhones close the page. Nothing may use the tensor afterwards. Browsers without transfer() collect it later.
 */
export const free = ({ data }) => freeBuffer(data.buffer);
/** As free, for any buffer. */
export function freeBuffer(buffer) {
    if (buffer.byteLength)
        buffer.transfer?.(0);
}
export async function createSession(bytes, providers = ['wasm']) {
    const session = await runtime().InferenceSession.create(bytes, {
        executionProviders: providers,
        // Only errors: onnxruntime reports where it placed each node as a warning, on the console.
        logSeverityLevel: 3,
    });
    return {
        inputNames: session.inputNames,
        outputNames: session.outputNames,
        async run(feeds) {
            const tensors = Object.fromEntries(Object.entries(feeds).map(([name, t]) => [name, new (runtime().Tensor)(t.type, t.data, t.dims)]));
            const results = await session.run(tensors);
            return Object.fromEntries(Object.entries(results).map(([name, t]) => [
                name,
                { data: t.data, dims: t.dims, type: t.type },
            ]));
        },
        release: () => session.release(),
    };
}
