import type { Image } from './image.ts';
import type { TimeSignature } from './musicXml/tokens.ts';
import type { Element } from './xml.ts';
/** Where a line of music is on its page, as shares of the page from its top left, with the first measure on it. */
export interface LineLayout {
    /** Counted from 0 through the whole piece, as in its MusicXML. */
    measure: number;
    top: number;
    bottom: number;
    left: number;
    right: number;
}
/** A piece of a PDF's text, with its place as shares of the page from its top left. */
export interface TextItem {
    text: string;
    left: number;
    top: number;
    width: number;
    height: number;
}
type Bounds = Omit<LineLayout, 'measure'>;
/** How many measures the first part of a page has. */
export declare const countMeasures: (page: Element) => number;
/**
 * How long the first part of a page is, in quarter notes, from its time signatures: enough to tell how long a piece
 * is before all of it has been read. `carried` is what the page before ended in; 4/4 when nothing is known.
 */
export declare function countQuarters(page: Element, carried: (TimeSignature | null)[] | null): number;
/** The measures of the first part where a line starts, counted from 0 on the page, the first one included. */
export declare function lineStarts(page: Element): number[];
/**
 * The lines of a page, from top to bottom, each with the first measure on it: `bounds` are of the top staff of each
 * line, and `offset` is how many measures the pages before have. Where the two disagree, the lines they share are kept.
 */
export declare function linesOf(bounds: Bounds[], starts: number[], offset: number): LineLayout[];
interface Viewport {
    width: number;
    height: number;
    scale: number;
    convertToViewportPoint(x: number, y: number): number[];
}
/** The words on a PDF page, from PDF.js's getTextContent, without empty ones. */
export declare function textItemsOf(items: unknown[], viewport: Viewport): TextItem[];
/** The part of a picture page above a line of music, where its heading would be printed, for text recognition. */
export interface Strip {
    /** The measure that starts the line below. */
    measure: number;
    /** Where the strip is, as shares of the page from its top. It spans the whole width. */
    top: number;
    bottom: number;
    /** RGBA, as ImageData has it. */
    width: number;
    height: number;
    data: Uint8ClampedArray;
}
/**
 * The strips above the lines of a page where a title or a heading may be: above the first line, an indented line and
 * a line with more space above it than the others. Each runs from the line above, or the top of the page.
 */
export declare function stripsOf(image: Image, lines: LineLayout[]): Strip[];
export {};
