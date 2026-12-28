import { type Session, type Tensor } from '../onnx.ts';
import { EncodedSymbol } from './vocabulary.ts';
export declare class ScoreDecoder {
    private session;
    constructor(session: Session);
    generate(startToken: number, nonoteToken: number, context: Tensor): Promise<EncodedSymbol[]>;
}
