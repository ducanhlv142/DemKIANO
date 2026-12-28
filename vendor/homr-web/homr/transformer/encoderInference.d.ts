import type { Session, Tensor } from '../onnx.ts';
export declare class Encoder {
    private session;
    constructor(session: Session);
    generate(x: Float32Array, dims: number[]): Promise<Tensor>;
}
