let loaded;
let loading;
/** The loader wraps the module, because a module with then() can't be returned from a promise. */
let loader;
const live = new Set();
/**
 * Says how to get the OpenCV.js module: require() in Node, importScripts or an import in a worker. OpenCV.js's
 * module has a then() of its own, which bundlers and Node's import treat as a promise, so it is never imported here.
 */
export function setCvLoader(load) {
    loader = load;
}
/** Loads OpenCV.js once, with the loader setCvLoader was given. */
export function loadCv() {
    loading ??= (async () => {
        if (!loader)
            throw new Error('No OpenCV.js loader: call setCvLoader first');
        loaded = (await loader()).cv;
        return { cv: loaded };
    })().then(() => undefined);
    return loading;
}
/** OpenCV.js, once loadCv has finished. */
export function cv() {
    if (!loaded)
        throw new Error('OpenCV.js is not loaded yet: await loadCv() first');
    return loaded;
}
/** Counts an OpenCV.js object until it is deleted. */
export function track(object) {
    live.add(object);
    const remove = object.delete.bind(object);
    object.delete = () => {
        live.delete(object);
        remove();
    };
    return object;
}
/** How many images and vectors are alive: zero once a page is read. */
export const liveCount = () => live.size;
export const mat = (rows, cols, type, scalar) => track(rows === undefined
    ? new (cv().Mat)()
    : scalar
        ? new (cv().Mat)(rows, cols, type, scalar)
        : new (cv().Mat)(rows, cols, type));
export const matFromArray = (rows, cols, type, data) => track(cv().matFromArray(rows, cols, type, data));
export const matVector = () => track(new (cv().MatVector)());
export const pointVector = () => track(new (cv().PointVector)());
/** Runs work with a keep() that marks objects to delete when the work returns or throws. */
export function withMats(run) {
    const kept = [];
    try {
        return run((object) => {
            kept.push(object);
            return object;
        });
    }
    finally {
        for (const object of kept)
            if (!object.isDeleted())
                object.delete();
    }
}
/** The size of OpenCV.js's WebAssembly memory, which only grows: read through a Mat's view onto it. */
export function heapBytes() {
    return withMats((keep) => keep(mat(1, 1, cv().CV_8UC1)).data.buffer.byteLength);
}
