// Ported from homr (https://github.com/liebharc/homr), homr/constants.py, AGPL-3.0 with homr's exception.
export const numberOfLinesOnAStaff = 5;
export const maxNumberOfLedgerLines = 4;
export const toleranceForStaffLineDetection = (unitSize) => unitSize / 3;
export const maxLineGapSize = (unitSize) => 5 * unitSize;
export const isShortLine = (unitSize) => unitSize / 5;
export const isShortConnectedLine = (unitSize) => 2 * unitSize;
export const barLineMaxWidth = (unitSize) => 2 * unitSize;
export const barLineMinHeight = (unitSize) => 3 * unitSize;
export const blackSpotRemovalThreshold = (unitSize) => 2 * unitSize;
export const staffLineSegmentXTolerance = 10;
export const durationOfQuarter = 16;
export const imageNoiseLimit = 50;
export const staffPositionTolerance = 50;
export const maxAngleForLinesToBeParallel = 10;
export const NOTEHEAD_SIZE_RATIO = 1.285714;
/** Divisions of a quarter note, as homr starts its beat count. */
export const DURATION_OF_QUARTER = 16;
