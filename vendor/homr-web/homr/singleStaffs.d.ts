import type { RotatedBoundingBox } from './boundingBoxes.ts';
import type { InputPredictions, Note, Staff } from './model.ts';
import { type NoteheadWithStem } from './noteDetection.ts';
import { type PredictedSymbols } from './symbols.ts';
/** The page has no staff. */
export declare class NoStaffDetectedError extends Error {
    name: string;
}
export interface SingleStaffs {
    noteheadsWithStems: NoteheadWithStem[];
    barLineBoxes: RotatedBoundingBox[];
    staffs: Staff[];
    notes: Note[];
}
/** The rest of detect_single_staffs, from the symbols on: predictSymbols and breakWideFragments come first. */
export declare function staffsFromSymbols(predictions: InputPredictions, symbols: PredictedSymbols): SingleStaffs;
export declare function detectSingleStaffs(predictions: InputPredictions): SingleStaffs;
