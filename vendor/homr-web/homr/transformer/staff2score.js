import { BOS_TOKEN, NONOTE_TOKEN } from './configs.js';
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
        const context = await this.encoder.generate(transform(image), [1, 1, image.height, image.width]);
        return this.decoder.generate(BOS_TOKEN, NONOTE_TOKEN, context);
    }
}
