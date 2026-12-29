import { EOS_TOKEN } from './configs.js';
import { EncodedSymbol, INVERSE } from './vocabulary.js';
/** homr's detokenize leaves these out, but its vocabularies name them BOS, EOS and PAD, so it leaves out nothing. */
const SPECIAL = new Set(['[BOS]', '[EOS]', '[PAD]']);
/** homr's detokenize of one token: the special tokens give nothing. */
function detokenize(index, branch) {
    const token = INVERSE[branch].get(index);
    if (token === undefined)
        throw new Error(`Unknown ${branch} token ${index}`);
    return SPECIAL.has(token) ? undefined : token;
}
export class ScoreDecoder {
    session;
    constructor(session) {
        this.session = session;
    }
    /**
     * Changed for DemKIANO: the model holds the loop over the symbols, so a staff takes one call and the caches, 42 MB a
     * symbol, no longer pass through JavaScript. Each step computes what homr's own decoder does; see tools/mo-hinh there.
     */
    async generate(context) {
        const { tokens, centers } = await this.session.run({ dk_ctx: context });
        const rows = tokens.data;
        const symbols = [];
        for (let at = 0; at < rows.length; at += 6) {
            const [rhythm, pitch, lift, articulation, slur, position] = Array.from(rows.subarray(at, at + 6), Number);
            if (rhythm === EOS_TOKEN)
                break;
            const word = (index, branch) => {
                const value = detokenize(index, branch);
                // homr takes the first detokenized token, which fails if it was a special one.
                if (value === undefined)
                    throw new Error(`The model gave a special token for ${branch}`);
                return value;
            };
            symbols.push(new EncodedSymbol(word(rhythm, 'rhythm'), word(pitch, 'pitch'), word(lift, 'lift'), word(articulation, 'articulation'), word(slur, 'slur'), word(position, 'position'), { shape: [2], dtype: 'float32', data: centers.data.slice(at / 3, at / 3 + 2) }));
        }
        return symbols;
    }
}
