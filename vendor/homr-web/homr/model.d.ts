import { type AngledBoundingBox, BoundingBox, BoundingEllipse, type Point, RotatedBoundingBox } from './boundingBoxes.ts';
import type { Image } from './image.ts';
export type Transformation = (point: Point) => Point;
export declare class InputPredictions {
    original: Image;
    preprocessed: Image;
    notehead: Image;
    symbols: Image;
    staff: Image;
    clefsKeys: Image;
    stemsRest: Image;
    constructor(original: Image, preprocessed: Image, notehead: Image, symbols: Image, staff: Image, clefsKeys: Image, stemsRest: Image);
}
/** A Python Enum member. */
export declare class HomrEnum {
    readonly type: string;
    readonly name: string;
    readonly value: number;
    constructor(type: string, name: string, value: number);
}
export declare const StemDirection: {
    UP: HomrEnum;
    DOWN: HomrEnum;
};
export declare const NoteHeadType: {
    HOLLOW: HomrEnum;
    SOLID: HomrEnum;
};
export declare abstract class SymbolOnStaff {
    center: Point;
    constructor(center: Point);
    abstract copy(): SymbolOnStaff;
    transformCoordinates(transformation: Transformation): this;
}
export declare class Accidental extends SymbolOnStaff {
    box: BoundingBox;
    position: number;
    constructor(box: BoundingBox, position: number);
    copy(): Accidental;
}
export declare class Rest extends SymbolOnStaff {
    box: BoundingBox;
    hasDot: boolean;
    constructor(box: BoundingBox);
    /** As homr's: the copy loses the dot. */
    copy(): Rest;
}
export declare const noteNames: string[];
export declare class Note extends SymbolOnStaff {
    box: BoundingEllipse;
    position: number;
    stem: RotatedBoundingBox | null;
    stemDirection: HomrEnum | null;
    hasDot: boolean;
    beams: RotatedBoundingBox[];
    flags: RotatedBoundingBox[];
    constructor(box: BoundingEllipse, position: number, stem: RotatedBoundingBox | null, stemDirection: HomrEnum | null);
    /** As homr's: the copy loses the dot, beams and flags. */
    copy(): Note;
}
export declare class BarLine extends SymbolOnStaff {
    box: RotatedBoundingBox;
    constructor(box: RotatedBoundingBox, center?: Point | null);
    copy(): BarLine;
}
export declare class Clef extends SymbolOnStaff {
    box: BoundingBox;
    constructor(box: BoundingBox);
    copy(): Clef;
}
export declare class StaffPoint {
    x: number;
    y: number[];
    angle: number;
    averageUnitSize: number;
    constructor(x: number, y: number[], angle: number);
    merge(other: StaffPoint): StaffPoint;
    findPositionInUnitSizes(box: AngledBoundingBox): number;
    transformCoordinates(transformation: Transformation): StaffPoint;
}
export declare class Staff {
    grid: StaffPoint[];
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    averageUnitSize: number;
    symbols: SymbolOnStaff[];
    isGrandstaff: boolean;
    _yTolerance: number;
    constructor(grid: StaffPoint[]);
    isOnStaffZone(item: AngledBoundingBox): boolean;
    merge(other: Staff): Staff;
    /** The inverse of merge: a grand staff's upper and lower staff. */
    split(): [Staff, Staff] | null;
    addSymbol(symbol: SymbolOnStaff): void;
    getAt(x: number): StaffPoint | null;
    getNotes(): Note[];
    extendToXRange(minX: number, maxX: number): Staff;
    copy(): Staff;
    transformCoordinates(transformation: Transformation): Staff;
}
/** A grand staff or a staff with several voices. */
export declare class MultiStaff {
    connections: RotatedBoundingBox[];
    /** The staff relation model is sure that the staffs belong together. */
    certain: boolean;
    staffs: Staff[];
    constructor(staffs: Staff[], connections: RotatedBoundingBox[], 
    /** The staff relation model is sure that the staffs belong together. */
    certain?: boolean);
    merge(other: MultiStaff): MultiStaff;
    breakApart(): MultiStaff[];
}
/** Lets other modules' classes be rebuilt from recordings. */
export declare function registerClass(name: string, type: {
    prototype: object;
}): void;
export declare function registerEnum(value: HomrEnum): void;
/** Rebuilds homr's objects from a recording, field by field, as homr left them. */
export declare function fromRecord(value: unknown): unknown;
/** The recording homr would make of an object, for comparing. */
export declare function toRecord(value: unknown): unknown;
