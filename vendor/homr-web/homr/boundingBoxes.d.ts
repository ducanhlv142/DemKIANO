import { type Image } from './image.ts';
import type { NdArray } from './ndarray.ts';
export type Point = [number, number];
/** OpenCV's RotatedRect as Python gives it: ((x, y), (width, height), angle). */
export type RotatedRect = [Point, [number, number], number];
/** (x1, y1, x2, y2). */
export type Rect = [number, number, number, number];
export type Polygon = Point[];
/**
 * cv2.boxPoints(box): OpenCV's RotatedRect::points, in single precision as its C++ computes it. OpenCV.js's own
 * RotatedRect.points is JavaScript in double precision, which rounds differently.
 */
export declare function boxPoints(box: RotatedRect): Point[];
/** cv2.boxPoints(box).astype(np.int64): the corners, cut towards zero. */
export declare const boxPointsInt: (box: RotatedRect) => Polygon;
/** cv2.ellipse2Poly(center, axes, angle, 0, 360, 1). */
export declare function ellipse2Poly(center: Point, axes: Point, angle: number): Polygon;
export declare function calculateEdgesOfRotatedRectangle(box: RotatedRect): [Point, Point, Point, Point];
export declare function doPolygonsOverlap(poly1: Polygon, poly2: Polygon): boolean;
export declare abstract class AnyPolygon {
    polygon: Polygon;
    constructor(polygon: Polygon);
}
export declare class BoundingBox extends AnyPolygon {
    box: Rect;
    contours: NdArray | null;
    debugId: number;
    center: Point;
    size: [number, number];
    rotatedBox: RotatedRect;
    constructor(box: Rect, contours: NdArray | null, debugId?: number);
    extract(image: Image): Image;
    blankEverythingOutsideOfBox(image: Image): Image;
    increaseSizeInEachDimension(increase: number, imageSize: [number, number]): BoundingBox;
}
export declare abstract class AngledBoundingBox extends AnyPolygon {
    contours: NdArray | null;
    debugId: number;
    box: RotatedRect;
    center: Point;
    size: [number, number];
    angle: number;
    topLeft: Point;
    bottomLeft: Point;
    topRight: Point;
    bottomRight: Point;
    constructor(box: RotatedRect, contours: NdArray | null, polygon: Polygon, debugId?: number);
    isOverlapping(other: AnyPolygon): boolean;
    isOverlappingWithAny(others: readonly AngledBoundingBox[]): boolean;
    /** A fast check: false means the shapes don't touch, true that they might. */
    canShapesPossiblyTouch(other: AnyPolygon): boolean;
    /** The key of Python's hash and ==: the box. */
    get key(): string;
    /** Python's ==: the same box. */
    equals(other: unknown): boolean;
}
export declare class RotatedBoundingBox extends AngledBoundingBox {
    constructor(box: RotatedRect, contours: NdArray | null, debugId?: number);
    isIntersecting(other: RotatedBoundingBox): boolean;
    ensureMinDimension(minWidth: number, minHeight: number): RotatedBoundingBox;
    makeBoxThicker(thickness: number): RotatedBoundingBox;
    moveToXHorizontalBy(xDelta: number): RotatedBoundingBox;
    makeBoxTaller(thickness: number): RotatedBoundingBox;
    makeBoxTallerKeepCenter(thickness: number): RotatedBoundingBox;
    getCenterExtrapolated(x: number): number;
    isOverlappingExtrapolated(other: RotatedBoundingBox, unitSize: number): boolean;
    private with;
}
export declare class BoundingEllipse extends AngledBoundingBox {
    constructor(box: RotatedRect, contours: NdArray | null, debugId?: number);
    makeBoxThicker(thickness: number): BoundingEllipse;
    makeBoxTaller(thickness: number): RotatedBoundingBox;
}
/** A contour as homr has it: int32 points of shape (n, 1, 2). */
export declare const contourOf: (points: Int32Array) => NdArray;
/** cv2.findContours(image, mode, CHAIN_APPROX_SIMPLE)[0], in OpenCV's order. */
export declare function findContours(image: Image, mode: number): NdArray[];
export declare const minAreaRect: (contour: NdArray) => RotatedRect;
export declare function createRotatedBoundingBoxes(image: Image, { skipMerging, minSize, maxSize, thickenBoxes, }?: {
    skipMerging?: boolean;
    minSize?: [number, number] | null;
    maxSize?: [number, number] | null;
    thickenBoxes?: number | null;
}): RotatedBoundingBox[];
export declare const createRotatedBoundingBox: (contour: NdArray, debugId: number) => RotatedBoundingBox;
export declare function createBoundingEllipses(image: Image, { skipMerging, minSize, maxSize, }?: {
    skipMerging?: boolean;
    minSize?: [number, number] | null;
    maxSize?: [number, number] | null;
}): BoundingEllipse[];
export declare class UnionFind {
    parent: number[];
    rank: number[];
    constructor(n: number);
    find(x: number): number;
    union(x: number, y: number): void;
}
/** The boxes from `start` on that might touch a box; the exact check follows. */
export declare function touchCandidates(boxes: readonly AngledBoundingBox[], box: AngledBoundingBox, start: number): number[];
export declare function mergeOverlayingBoundingBoxes<T extends AngledBoundingBox>(boxes: readonly T[]): T[][];
