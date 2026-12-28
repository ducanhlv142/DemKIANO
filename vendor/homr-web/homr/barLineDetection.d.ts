import { type RotatedBoundingBox } from './boundingBoxes.ts';
import { type Image } from './image.ts';
import { type Staff } from './model.ts';
export declare function prepareBarLineImage(image: Image): Image;
/** Keeps the bar line candidates of a bar line's size. */
export declare function detectBarLines(barLines: RotatedBoundingBox[], unitSize: number): RotatedBoundingBox[];
/**
 * Adds the bar lines which reach from the top to the bottom line of a staff, centred on its middle line. A bar
 * line through a whole system is added to each staff.
 */
export declare function addBarLinesToStaffs(staffs: Staff[], barLines: RotatedBoundingBox[]): void;
