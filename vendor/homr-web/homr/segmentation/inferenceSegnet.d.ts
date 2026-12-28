import type { Image } from '../image.ts';
import { type Session } from '../onnx.ts';
export interface ExtractResult {
    staff: Image;
    symbols: Image;
    stemsRests: Image;
    notehead: Image;
    clefsKeys: Image;
}
/** homr's extract and inference: the five masks of a gray page. */
export declare function extract(image: Image, session: Session, { stepSize, fp16 }?: {
    stepSize?: number;
    fp16?: boolean;
}): Promise<ExtractResult>;
