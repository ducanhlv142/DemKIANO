import { type InputPredictions, MultiStaff, Staff } from './model.ts';
import type { NdArray } from './ndarray.ts';
import type { Session } from './onnx.ts';
export declare const CLASSES: string[];
/** The page as channels in [0, 1], scaled to PIXELS_PER_UNIT: (height, width, 5). */
interface Page {
    width: number;
    height: number;
    data: Float32Array;
}
export declare function pageChannels(predictions: InputPredictions, unitSize: number): [Page, number];
/** The left margin and the start of two staffs, one above the other. */
export declare function pairCrop(page: Page, scale: number, upper: Staff, lower: Staff): Float32Array;
/** Each staff with the next staff below it, among those that overlap horizontally. */
export declare function verticalPairs(staffs: Staff[]): [number, number][];
/** The vertical pairs of a page, with their crops. */
export declare function pageInputs(predictions: InputPredictions, staffs: Staff[]): [[number, number][], NdArray];
export declare class StaffRelationModel {
    private session;
    constructor(session: Session);
    /** The probability of each class for each pair (pairs × classes): the softmax of the logits, in float32. */
    predict(crops: NdArray, features?: NdArray | null): Promise<NdArray>;
}
/**
 * Joins the staffs of a pair into one system unless the model sees them as separate, and merges the pairs it sees as
 * grand staffs. A system of several staffs is certain if the model is sure all its pairs belong together.
 */
export declare function groupStaffs(staffs: Staff[], pairs: [number, number][], probabilities: NdArray): MultiStaff[];
/** Each staff with the closest staff right of it in the same row. */
export declare function horizontalPairs(staffs: Staff[]): [number, number][];
/** Joins staffs which the second model sees as pieces of one staff. */
export declare function joinPiecesWithModel(predictions: InputPredictions, staffs: Staff[], model: StaffRelationModel): Promise<Staff[]>;
export {};
