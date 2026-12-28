import { addAccidentals } from './accidentals.ts';
import * as m from './model.ts';
export declare const PASSES: (typeof addAccidentals)[];
/** A part with nothing in its first measure gets a rest there as short as another part's pickup. */
export declare function shortenMeasureRestsInPickup(parts: m.Part[]): void;
