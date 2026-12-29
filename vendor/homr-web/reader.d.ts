import { type Model } from './manifest.ts';
import type { FromWorker, Providers, ReadResult, ToWorker } from './protocol.ts';
export interface Progress {
    step: 'models' | 'pages';
    done: number;
    total: number;
    /** On pages steps: how long the music read so far is, in quarter notes, from its time signatures. */
    quarters?: number;
}
export interface ReaderOptions {
    /** The model's bytes, from wherever the page keeps them: the library never downloads anything. */
    loadModel(model: Model): Promise<ArrayBuffer | Uint8Array>;
    onProgress?(progress: Progress): void;
    /** 'auto' uses WebGPU for segmentation and the encoder where there is a graphics card; 'wasm' never does. */
    providers?: Providers;
    /**
     * Asks for each model when a page needs it and lets go of it after, so that the big ones are never in memory
     * together. loadModel is then called once a page for each model, and should answer from the page's own storage.
     */
    lazy?: boolean;
    /** At most this many threads; fewer take less memory and more time. */
    threads?: number;
    /** Where the PDF.js assets of homr-web (dist/pdfjs) are served, ending in a slash. */
    assets?: string | URL;
    /** Adds the seconds each stage of each page took to the results, for measuring. */
    timings?: boolean;
}
export interface Reader {
    /** Reads pages in order as one piece: PDFs and pictures, one Blob or several. */
    read(pages: Blob | Blob[], options?: {
        signal?: AbortSignal;
    }): Promise<ReadResult>;
    /** Ends the worker, which frees the models. */
    close(): void;
}
/** What the reader needs of a Worker; tests give a fake one. */
export interface WorkerLike {
    postMessage(message: ToWorker, transfer?: Transferable[]): void;
    addEventListener(type: 'message', listener: (event: MessageEvent<FromWorker>) => void): void;
    addEventListener(type: 'error', listener: (event: ErrorEvent) => void): void;
    terminate(): void;
}
export declare function createReader(options: ReaderOptions, startWorker?: () => WorkerLike): Promise<Reader>;
