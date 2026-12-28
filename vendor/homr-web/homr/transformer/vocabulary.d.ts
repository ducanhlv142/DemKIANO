import type { Point } from '../boundingBoxes.ts';
import { Fraction } from '../fraction.ts';
import type { NdArray } from '../ndarray.ts';
export declare const nonote = ".";
/** For decorations of a note, if there is none. */
export declare const empty = "_";
export type Branch = 'rhythm' | 'pitch' | 'lift' | 'articulation' | 'slur' | 'position';
export declare const VOCABULARY: Record<Branch, Record<string, number>>;
export declare const INVERSE: Record<Branch, Map<number, string>>;
export declare const isLowerPosition: (position: string) => boolean;
export declare const isUpperOrHasNoPosition: (position: string) => boolean;
export declare const hasRhythmSymbolAPosition: (rhythm: string) => boolean;
export declare const DYNAMICS_MODIFIER: string[];
/** Clefs with a small 8 above or below. Pitches are written pitches; the MusicXML writer makes them sounding. */
export declare const OCTAVE_CLEFS: string[];
/** An octave shift lasts until octaveShiftStop or the end of the staff. */
export declare const OCTAVE_SHIFTS: string[];
export declare const OCTAVE_SHIFT_STOP = "octaveShiftStop";
/** Articulations joined by _, keeping dynamic modifiers such as dynamic_dolce together. */
export declare function splitArticulations(articulation: string): string[];
/** A musical symbol split into the decoder's branches. */
export declare class EncodedSymbol {
    rhythm: string;
    pitch: string;
    lift: string;
    articulation: string;
    slur: string;
    position: string;
    /** From the transformer's attention: imprecise, ordered as the image patches are scanned. */
    coordinates: NdArray | Point | null;
    /** The coordinates mapped back to the image given to homr. */
    imageCoordinates: Point | null;
    _duration: SymbolDuration | null;
    constructor(rhythm: string, pitch?: string, lift?: string, articulation?: string, slur?: string, position?: string, coordinates?: NdArray | Point | null);
    /** Python's copy.copy: a new symbol with the same fields. */
    copy(): EncodedSymbol;
    isTuplet(): boolean;
    removeTuplet(): EncodedSymbol;
    changeLift(lift: string): EncodedSymbol;
    toUpperPosition(): EncodedSymbol;
    isValid(): boolean;
    addArticulations(articulations: string[]): EncodedSymbol;
    addSlurs(slurs: string[]): EncodedSymbol;
    stripArticulations(toBeRemoved: string[], removeAll?: boolean): [string[], EncodedSymbol];
    stripSlurs(toBeRemoved: string[], removeAll?: boolean): [string[], EncodedSymbol];
    /** The length of a note or rest, from its **kern duration. */
    getDuration(): SymbolDuration;
    toString(): string;
    /** Python's == and hash: the same six fields. */
    get key(): string;
    equals(other: unknown): boolean;
}
export declare class SymbolDuration {
    baseDuration: Fraction;
    dots: number;
    kern: number;
    actualNotes: number;
    normalNotes: number;
    fraction: Fraction;
    constructor(baseDuration: Fraction, dots: number, actualNotes: number, normalNotes: number, kern: number);
}
/** The power of two at or below n; 1 below 1, which gives wrong rhythms but something. */
export declare const priorPowerOfTwo: (n: number) => number;
/** A Humdrum **kern duration as a SymbolDuration. */
export declare function kernToSymbolDuration(kern: string): SymbolDuration;
/** Python's sorted() of symbols, whose __lt__ is str(self) > str(other): by text, descending, stable. */
export declare const sortSymbols: (symbols: EncodedSymbol[]) => EncodedSymbol[];
export declare function removeDuplicatedSymbols(symbols: EncodedSymbol[], cleanupTuplets?: boolean): EncodedSymbol[];
export declare function sortTokenChords(symbols: EncodedSymbol[], keepChordSymbol?: boolean): EncodedSymbol[][];
export declare const BEAMS: string[];
/** Octaves between written and sounding pitch, such as -1 for clef_G2_8vb. */
export declare const octavesOfClef: (clef: string) => -1 | 0 | 1;
/** Octaves between written and sounding pitch, such as 1 for octaveShift_8va. */
export declare const octavesOfShift: (shift: string) => -1 | 0 | 1;
/** Moves a pitch like C4 by whole octaves. */
export declare function transposeOctaves(pitch: string, octaves: number): string;
/** Splits the value of the slur branch, such as into ["slurStart", "beamStop"]. */
export declare function splitSlurAndBeam(value: string): [string, string];
