/**
 * OpenCV.js, loaded once. Its memory is not garbage collected, so the port makes images and vectors only through
 * the helpers here, which count them until they are deleted, and keeps them in withMats where it can.
 */
export type Cv = any;
export interface Deletable {
    delete(): void;
    isDeleted(): boolean;
}
/**
 * Says how to get the OpenCV.js module: require() in Node, importScripts or an import in a worker. OpenCV.js's
 * module has a then() of its own, which bundlers and Node's import treat as a promise, so it is never imported here.
 */
export declare function setCvLoader(load: () => Promise<{
    cv: Cv;
}>): void;
/** Loads OpenCV.js once, with the loader setCvLoader was given. */
export declare function loadCv(): Promise<void>;
/** OpenCV.js, once loadCv has finished. */
export declare function cv(): Cv;
/** Counts an OpenCV.js object until it is deleted. */
export declare function track<T extends Deletable>(object: T): T;
/** How many images and vectors are alive: zero once a page is read. */
export declare const liveCount: () => number;
export declare const mat: (rows?: number, cols?: number, type?: number, scalar?: number[]) => any;
export declare const matFromArray: (rows: number, cols: number, type: number, data: ArrayLike<number>) => any;
export declare const matVector: () => any;
export declare const pointVector: () => any;
/** Runs work with a keep() that marks objects to delete when the work returns or throws. */
export declare function withMats<T>(run: (keep: <M extends Deletable>(object: M) => M) => T): T;
/** The size of OpenCV.js's WebAssembly memory, which only grows: read through a Mat's view onto it. */
export declare function heapBytes(): number;
