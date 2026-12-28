export declare const numberOfLinesOnAStaff = 5;
export declare const maxNumberOfLedgerLines = 4;
export declare const toleranceForStaffLineDetection: (unitSize: number) => number;
export declare const maxLineGapSize: (unitSize: number) => number;
export declare const isShortLine: (unitSize: number) => number;
export declare const isShortConnectedLine: (unitSize: number) => number;
export declare const barLineMaxWidth: (unitSize: number) => number;
export declare const barLineMinHeight: (unitSize: number) => number;
export declare const blackSpotRemovalThreshold: (unitSize: number) => number;
export declare const staffLineSegmentXTolerance = 10;
export declare const durationOfQuarter = 16;
export declare const imageNoiseLimit = 50;
export declare const staffPositionTolerance = 50;
export declare const maxAngleForLinesToBeParallel = 10;
export declare const NOTEHEAD_SIZE_RATIO = 1.285714;
/** Divisions of a quarter note, as homr starts its beat count. */
export declare const DURATION_OF_QUARTER = 16;
