import type { Point } from './boundingBoxes.ts';
import type { Image } from './image.ts';
import type { Staff } from './model.ts';
/** A 2 × 3 affine matrix, row by row. */
type Affine = [number, number, number, number, number, number];
export declare class DelaunayTriangulation {
    points: Point[];
    simplices: [number, number, number][];
    constructor(points: Point[]);
    /** The first point within 1e-3, by NumPy's single-precision norm. */
    private findPointIndex;
    /** The first triangle containing the point, by barycentric coordinates. */
    findSimplex(point: Point): number;
}
export declare class PiecewiseAffineTransform {
    srcPoints: Point[];
    dstPoints: Point[];
    triangulation: DelaunayTriangulation | null;
    affineMatrices: (Affine | null)[];
    estimate(src: Point[], dst: Point[]): void;
    transformPoint(point: Point): Point;
    /** Maps a point of the warped image back, by the same triangles, looked up by their destination corners. */
    inverseTransformPoint(point: Point): Point;
    /** Warps a gray image triangle by triangle; pixels no triangle covers get fill. */
    warpImage(image: Image, fill?: number): Image;
}
export declare class StaffDewarping {
    tform: PiecewiseAffineTransform | null;
    constructor(tform: PiecewiseAffineTransform | null);
    dewarp(image: Image, fill?: number): Image;
    dewarpPoint: (point: Point) => Point;
    undewarpPoint: (point: Point) => Point;
}
/** Points along the staff as it is (span) and as it should be, straight (optimal). */
export declare function calculateSpanAndOptimalPoints(staff: Staff, image: Image): [Point[][], Point[][]];
export declare function calculateDewarpTransformation(image: Image, source: Point[][], destination: Point[][]): StaffDewarping;
export declare function dewarpStaffImage(image: Image, staff: Staff): StaffDewarping;
export {};
