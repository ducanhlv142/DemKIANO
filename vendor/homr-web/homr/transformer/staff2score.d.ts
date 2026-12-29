import type { Image } from '../image.ts';
import { type Session, type Tensor } from '../onnx.ts';
import type { EncodedSymbol } from './vocabulary.ts';
/** The image in [0, 1], normalised, as homr's ConvertToArray: in double precision, then float32. */
export declare function transform(image: Image): Float32Array;
export declare class Staff2Score {
    private encoder;
    private decoder;
    constructor(encoder: Session, decoder: Session);
    predict(image: Image): Promise<EncodedSymbol[]>;
    /** The first half of predict: what the encoder sees in the image. */
    encode(image: Image): Promise<Tensor>;
    /** The second half of predict, which frees the context. */
    decode(context: Tensor): Promise<EncodedSymbol[]>;
}
