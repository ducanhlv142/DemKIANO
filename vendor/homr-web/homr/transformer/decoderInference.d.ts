import type { Session, Tensor } from '../onnx.ts';
import { EncodedSymbol } from './vocabulary.ts';
export declare class ScoreDecoder {
    private session;
    constructor(session: Session);
    /**
     * Changed for DemKIANO: the model holds the loop over the symbols, so a staff takes one call and the caches, 42 MB a
     * symbol, no longer pass through JavaScript. Each step computes what homr's own decoder does; see tools/mo-hinh there.
     */
    generate(context: Tensor): Promise<EncodedSymbol[]>;
}
