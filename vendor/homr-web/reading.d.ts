import { type ModelName } from './homr/models.ts';
import { type Session } from './homr/onnx.ts';
import { type DrawnPage } from './pages.ts';
import type { FromWorker } from './protocol.ts';
/** What differs between a browser and Node. */
export interface Host {
    post(message: FromWorker, transfer?: ArrayBuffer[]): void;
    /** A session for the model with this name, on whatever the host runs models on. */
    createSession(name: ModelName, bytes: Uint8Array): Promise<Session>;
    drawPages(files: Blob[]): AsyncGenerator<DrawnPage>;
    countPages(files: Blob[]): Promise<number>;
    /** Whether the seconds of each stage go into the results. */
    timings(): boolean;
}
export declare function createReading(host: Host): {
    loadModel: (name: ModelName, sha256: string, bytes: ArrayBuffer) => Promise<void>;
    useLazily: (bytesOf: (name: ModelName) => Promise<{
        sha256: string;
        bytes: ArrayBuffer;
    }>) => void;
    read: (id: number, files: Blob[]) => Promise<void>;
    reportError: (error: unknown, id: number | null) => void;
};
