import type { Point } from './boundingBoxes.ts';
export type PointMapping = (point: Point) => Point;
export declare const identity: PointMapping;
/** The inverse of cropping an image at the top left corner (x, y). */
export declare const undoCrop: (x: number, y: number) => PointMapping;
/** The inverse of resizing; shapes are NumPy's (height, width, ...). */
export declare function undoResize(shapeBefore: readonly number[], shapeAfter: readonly number[]): PointMapping;
/** Applies the mappings in order: list the inverse of the last transformation first. */
export declare const chain: (...mappings: PointMapping[]) => PointMapping;
