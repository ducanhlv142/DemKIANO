import { type EncodedSymbol } from './transformer/vocabulary.ts';
/** The symbols of one voice of a page, with the triplets that were read as plain notes restored. */
export declare function restoreUnmarkedTriplets(symbols: EncodedSymbol[]): EncodedSymbol[];
