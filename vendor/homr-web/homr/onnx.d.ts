/** ONNX models through onnxruntime-web, made from bytes the caller gives: the library fetches nothing itself. */
import type * as Ort from 'onnxruntime-web';
/**
 * Sets the onnxruntime-web build in use: the plain one in Node's tests, the WebGPU one in the worker. Its WebGPU
 * build fetches its WebAssembly file by URL, which Node can't.
 */
export declare function setOrt(module: typeof Ort): void;
/** `cpu` is the processor in onnxruntime-node, where there is no WebAssembly build. */
export type Provider = 'webgpu' | 'wasm' | 'cpu';
export interface Tensor {
    data: Float32Array | Uint16Array | Int32Array | BigInt64Array | Uint8Array;
    dims: readonly number[];
    type: 'float32' | 'float16' | 'int32' | 'int64' | 'bool' | 'uint8';
}
/**
 * Gives back a tensor's memory at once. WebKit lets large buffers pile up for gigabytes before it collects them, which
 * makes iPhones close the page. Nothing may use the tensor afterwards. Browsers without transfer() collect it later.
 */
export declare const free: ({ data }: Tensor) => void;
/** As free, for any buffer. */
export declare function freeBuffer(buffer: ArrayBuffer): void;
export interface Session {
    inputNames: readonly string[];
    outputNames: readonly string[];
    run(feeds: Record<string, Tensor>): Promise<Record<string, Tensor>>;
    release(): Promise<void>;
}
export declare function createSession(bytes: Uint8Array, providers?: Provider[]): Promise<Session>;
