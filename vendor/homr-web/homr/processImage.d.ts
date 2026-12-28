import type { Image } from './image.ts';
import { type LineLayout } from './layout.ts';
import type { Models } from './models.ts';
import { type TimeSignature } from './musicXmlGenerator.ts';
import { NoStaffDetectedError } from './singleStaffs.ts';
import type { Element } from './xml.ts';
export { NoStaffDetectedError };
/** The steps of reading a page, for measuring where the time goes. */
export type Stage = 'prepare' | 'segmentation' | 'staffs' | 'parsing' | 'musicXml';
/** What reading a page found, besides its MusicXML. */
export interface PageInfo {
    /** Staffs found; 0 for a page without any, which is skipped. */
    staves: number;
    /** The median distance between staff lines, in pixels of the page as given; 0 without staffs. */
    staffSpace: number;
    /** Seconds each stage took. */
    stages: Partial<Record<Stage, number>>;
    /** Where each line of music is on the page, from top to bottom, with the measure that starts it. */
    lines: LineLayout[];
    /** How long the music of this page and the pages before is, in quarter notes. */
    quarters: number;
}
/** One page's MusicXML and what was found on it. */
export declare function readPage(image: Image, models: Models, inheritedTimes?: (TimeSignature | null)[] | null): Promise<{
    xml: Element;
    info: Omit<PageInfo, 'quarters'>;
}>;
/** The MusicXML of one page; inheritedTimes are the time signatures the previous page ends in. */
export declare function processImage(image: Image, models: Models, inheritedTimes?: (TimeSignature | null)[] | null): Promise<Element>;
export interface RunOptions {
    /** Called after each page, with its index, the seconds it took and what was found on it. */
    onPage?: (page: number, seconds: number, info: PageInfo) => void;
}
/** Reads pages in order into one piece, taking one page at a time; pages without a staff are skipped. */
export declare function runHomr(images: Iterable<Image> | AsyncIterable<Image>, models: Models, { onPage }?: RunOptions): Promise<Element>;
