import type { TimeSignature } from './musicXml/tokens.ts';
import { type EncodedSymbol } from './transformer/vocabulary.ts';
import { Element } from './xml.ts';
export type { TimeSignature };
export interface XmlGeneratorArguments {
    largePage?: boolean;
    metronome?: number;
    tempo?: number;
}
export declare const getPartId: (index: number) => string;
/**
 * The MusicXML of a page. inheritedTimes: the time signature at the end of the previous page, per part; a part that
 * doesn't start with a time signature continues in it.
 */
export declare function generateXml(args: XmlGeneratorArguments, staffs: EncodedSymbol[][], title: string, inheritedTimes?: (TimeSignature | null)[] | null): Element;
/** The last time signature of each part, such as to continue a score on the next page. */
export declare function lastTimeSignatures(root: Element): (TimeSignature | null)[];
