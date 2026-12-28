import type { Image } from './image.ts';
import type { Staff } from './model.ts';
import type { Staff2Score } from './transformer/staff2score.ts';
import { type EncodedSymbol } from './transformer/vocabulary.ts';
/** Without a grand staff, symbols the transformer put on a lower staff are left out. */
export declare const predictBest: (symbols: EncodedSymbol[], staff: Staff) => EncodedSymbol[];
export declare function parseStaffTromr(model: Staff2Score, staff: Staff, image: Image): Promise<EncodedSymbol[]>;
