import { free } from '../onnx.js';
import { ScoreDecoder } from './decoderInference.js';
import { Encoder } from './encoderInference.js';
const MEAN = 0.7931;
const STD = 0.1738;
/** The image in [0, 1], normalised, as homr's ConvertToArray: in double precision, then float32. */
export function transform(image) {
    return Float32Array.from(image.data, (v) => (v / 255 - MEAN) / STD);
}
export class Staff2Score {
    encoder;
    decoder;
    constructor(encoder, decoder) {
        this.encoder = new Encoder(encoder);
        this.decoder = new ScoreDecoder(decoder);
    }
    async predict(image) {
        return this.decode(await this.encode(image));
    }
    /** The first half of predict: what the encoder sees in the image. */
    encode(image) {
        return this.encoder.generate(transform(image), [1, 1, image.height, image.width]);
    }
    /** The second half of predict, which frees the context. */
    async decode(context) {
        try {
            return await this.decoder.generate(context);
        }
        finally {
            free(context);
        }
    }
}
