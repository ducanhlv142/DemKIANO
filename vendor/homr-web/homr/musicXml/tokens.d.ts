import { Fraction } from '../fraction.ts';
import { type EncodedSymbol } from '../transformer/vocabulary.ts';
export type TimeSignature = [string, string];
export declare const isTimed: (s: EncodedSymbol) => boolean;
/** In whole notes, 0 for grace notes. */
export declare const length: (s: EncodedSymbol) => Fraction;
export declare class SymbolChord {
    symbols: EncodedSymbol[];
    /** In whole notes from the start of the measure. */
    start: Fraction;
    constructor(symbols: EncodedSymbol[], 
    /** In whole notes from the start of the measure. */
    start?: Fraction);
    get rhythm(): string;
    isBarline: () => boolean;
    isNotes: () => boolean;
    isMultiRest: () => boolean;
    /** Notes and rests that take time; grace notes don't. */
    timed: () => EncodedSymbol[];
    intoPositions(): SymbolChord[];
}
/** Groups with their start times. */
export declare function groupIntoChords(voice: EncodedSymbol[]): SymbolChord[];
export declare function splitMixedChords(groups: SymbolChord[]): SymbolChord[];
/**
 * The division, one measure length per time signature (estimated from the measures up to the next one), and the
 * length of the measures before the first time signature.
 */
export declare function divisionAndMeasureLengths(groups: SymbolChord[]): [number, Fraction[], Fraction];
/** Beats and beat type of a time signature token; without a numerator, the beats come from the measure length. */
export declare function timeSignatureOf(rhythm: string, measureLength: Fraction): [number, number];
/** Whether a time signature comes before the first note, rest or bar line. */
export declare function startsWithTimeSignature(groups: SymbolChord[]): boolean;
export declare function timeSignatureLength(time: TimeSignature | null | undefined): Fraction | null;
