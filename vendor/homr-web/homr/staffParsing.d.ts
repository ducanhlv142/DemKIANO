import type { Image } from './image.ts';
import type { MultiStaff, Staff } from './model.ts';
import { type NumberReader } from './numberRecognition.ts';
import { type PointMapping } from './pointMapping.ts';
import { StaffRegions } from './staffRegions.ts';
import type { Staff2Score } from './transformer/staff2score.ts';
import { EncodedSymbol } from './transformer/vocabulary.ts';
/** The transformer's canvas. */
export declare const TR_OMR_MAX_HEIGHT = 256;
export declare const TR_OMR_MAX_WIDTH = 1280;
/** [width, height] that fit the canvas, keeping the aspect ratio. */
export declare function getTrOmrCanvasSize(height: number, width: number, marginTop?: number, marginBottom?: number): [number, number];
/** The image resized to the canvas size, on a white canvas, centred vertically. */
export declare function centerImageOnCanvas(image: Image, [width, height]: [number, number], marginTop?: number, marginBottom?: number): Image;
export declare const addImageIntoTrOmrCanvas: (image: Image) => Image;
/** Paints white the big dark areas at the edges, such as the shadow of a book's spine. */
export declare function removeBlackContoursAtEdgesOfImage(gray: Image, unitSize: number): Image;
/**
 * The staff image for the transformer, the staff in that image's coordinates, and a mapping from that image back to
 * the page.
 */
export declare function prepareStaffImage(staff: Staff, page: Image, regions: StaffRegions): {
    image: Image;
    staff: Staff;
    toPage: PointMapping;
};
/** For every system, the parts its staffs belong to: the staffs of the largest system. */
export declare function assignParts(staffs: MultiStaff[]): number[][] | null;
/** The order parse_staffs reads staffs in: voice by voice, system by system. */
export declare function readingOrder(input: MultiStaff[]): {
    staffs: MultiStaff[];
    parts: number[][];
    order: {
        staffIndex: number;
        voice: number;
        staff: Staff;
    }[];
};
/** The models parsing reads staffs with. */
export interface ParsingModels {
    staff2score: Staff2Score;
    numbers: NumberReader;
}
/** Reads one staff: its image, the transformer, the numbers, and where each symbol is in the input image. */
export declare function parseStaffImage(staff: Staff, page: Image, regions: StaffRegions, models: ParsingModels, pageToInputImage?: PointMapping): Promise<EncodedSymbol[]>;
/** The clefs, keys or time signatures (by prefix) before the first note or rest, with the chords joining them. */
export declare function leadingSigns(symbols: EncodedSymbol[], prefixes: readonly string[]): EncodedSymbol[];
/** Rests for a hidden staff: one per measure of a shown staff, with the same bar lines, clefs, key and time. */
export declare function measureRestsLike(symbols: EncodedSymbol[], isGrandstaff: boolean, clefs?: EncodedSymbol[] | null): EncodedSymbol[];
/** Joins the staffs' readings into voices, as the second half of parse_staffs. */
export declare function assembleVoices(results: Map<string, EncodedSymbol[]>, parts: number[][], layout: boolean[], voices: number): EncodedSymbol[][];
/** Straightens each staff and reads it; returns the symbols of each voice. */
export declare function parseStaffs(input: MultiStaff[], page: Image, models: ParsingModels, pageToInputImage?: PointMapping): Promise<EncodedSymbol[][]>;
