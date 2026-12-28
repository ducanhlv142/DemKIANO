import { RotatedBoundingBox } from './boundingBoxes.ts';
import { type Image } from './image.ts';
import { Staff } from './model.ts';
/** Thickens lines with a small ellipse, and makes the mask 0 and 1 again. */
export declare function makeLinesStronger(image: Image, kernelSize: [number, number]): Image;
/**
 * Splits wide fragments, which are often curved and get filtered later, into parts that follow the curve better.
 */
export declare function breakWideFragments(fragments: RotatedBoundingBox[], limit?: number): RotatedBoundingBox[];
export declare class StaffLineSegment {
    debugId: number;
    staffFragments: RotatedBoundingBox[];
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    constructor(debugId: number, staffFragments: RotatedBoundingBox[]);
    merge(other: StaffLineSegment): StaffLineSegment;
    getAt(x: number): RotatedBoundingBox | null;
    isOverlapping(other: StaffLineSegment): boolean;
}
/** Five parallel lines which, by a symbol on them, are likely a staff: where building a staff starts. */
export declare class StaffAnchor {
    staffLines: StaffLineSegment[];
    symbol: RotatedBoundingBox;
    unitSizes: number[];
    averageUnitSize: number;
    maxY: number;
    minY: number;
    zone: [number, number];
    constructor(staffLines: StaffLineSegment[], symbol: RotatedBoundingBox);
}
/** A staff made of the parts found on the image, with gaps, its lines starting and ending differently. */
export declare class RawStaff extends RotatedBoundingBox {
    staffId: number;
    lines: StaffLineSegment[];
    anchors: StaffAnchor[];
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    constructor(staffId: number, lines: StaffLineSegment[], anchors: StaffAnchor[]);
    merge(other: RawStaff): RawStaff;
}
/** Builds lines from fragments, then the staffs whose lines go through the anchors. */
export declare function findRawStaffsByConnectingLineFragments(anchors: StaffAnchor[], fragments: RotatedBoundingBox[]): RawStaff[];
/** The same staff, found twice but not connected, kept once. */
export declare function removeDuplicateStaffs(staffs: RawStaff[]): RawStaff[];
/** Joins the two parts of a staff that symbols interrupted over a long distance, if the gap between them has ink. */
export declare function mergeStaffsInSameRow(staffs: RawStaff[], ink?: Image | null): RawStaff[];
/** Joins fragments which continue each other, filling gaps by extrapolating, into line segments. */
export declare function connectStaffLines(staffLines: RotatedBoundingBox[], unitSize: number): StaffLineSegment[];
/** Two lines cross if their vertical order flips somewhere across their shared width. */
export declare function areLinesCrossing(lines: StaffLineSegment[]): boolean;
export declare function areLinesParallel(lines: StaffLineSegment[], unitSize: number): boolean;
/** Five parallel lines going over or interrupted by symbols that are always on a staff. */
export declare function findStaffAnchors(staffLines: RotatedBoundingBox[], anchorSymbols: RotatedBoundingBox[], areClefs?: boolean): StaffAnchor[];
/** A staff with the y of every line at every 10 pixels. */
export declare function resampleStaff(staff: RawStaff): Staff;
/** Removes staffs outside the page. */
export declare function filterEdgeOfVision(staffs: Staff[], height: number, width: number): Staff[];
/** Removes staffs of a neighbouring page, as in a photo of a book. */
export declare function filterNeighborPage(staffs: Staff[]): Staff[];
export declare function filterUnusualAnchors(anchors: StaffAnchor[]): StaffAnchor[];
/** Rows where staff lines are, as groups of five, in a vertical slice of the staff mask. */
export declare function findHorizontalLines(image: Image, x0: number, x1: number, unitSize: number, lineThreshold?: number): number[][];
/** The unit size from the staff lines around clefs, for pages without noteheads. */
export declare function estimateUnitSizeFromClefs(fragments: RotatedBoundingBox[], clefsKeys: RotatedBoundingBox[]): number | null;
/** The staffs of a page; staffs can be bent, have gaps and be interrupted by symbols. */
export declare function detectStaff(image: Image, fragments: RotatedBoundingBox[], clefsKeys: RotatedBoundingBox[], likelyBarOrRestLines: RotatedBoundingBox[], symbols?: Image | null): Staff[];
