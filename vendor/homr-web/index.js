/** homr-web: homr's optical music recognition in the browser. */
export { ReadError } from './errors.js';
export { MODELS } from './manifest.js';
export { createReader } from './reader.js';
/** Starts the library's worker; for its browser tests. */
export const startWorker = () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
