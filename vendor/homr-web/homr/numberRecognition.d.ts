import type { Image } from './image.ts';
import { type Staff } from './model.ts';
import type { Session } from './onnx.ts';
import { type EncodedSymbol } from './transformer/vocabulary.ts';
export interface StaffLines {
    top: number;
    unit: number;
}
/** The five lines closest to the vertical centre of the staff image. */
export declare function staffLines(staff: Staff, height: number): StaffLines;
/** The model's input around x, white outside the image. */
export declare function cropAt(gray: Image, x: number, lines: StaffLines): Uint8Array;
/** A number in right-aligned digit slots, and its probability; null if the slots don't form one. */
export declare function decodeDigits(probabilities: Float32Array, slots: number, classes: number): [number | null, number];
export interface Reading {
    numerator: number | null;
    denominator: number | null;
    count: number | null;
    probabilityTimeSignature: number;
    probabilityCount: number;
}
export declare class NumberReader {
    private session;
    constructor(session: Session);
    read(crops: Uint8Array[]): Promise<Reading[]>;
}
/**
 * Adds the numerator to time signatures (timeSignature/4 becomes timeSignature3/4) and turns a rest with a number
 * above it into a multi-measure rest (rest_14m). The staff must be in the staff image's coordinates. Changes the
 * symbols in place, as homr does.
 */
export declare function readNumbers(gray: Image, symbols: EncodedSymbol[], staff: Staff, reader: NumberReader): Promise<EncodedSymbol[]>;
