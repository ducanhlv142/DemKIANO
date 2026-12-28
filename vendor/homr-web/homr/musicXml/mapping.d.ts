/** Container ("" for a direct child of <notations>) and tag. */
export declare const ARTICULATIONS: Record<string, [string, string]>;
export declare const BEAMS: Record<string, string>;
export declare const BEAMS_PER_TYPE: Record<string, number>;
export declare const DURATION_NAMES: Record<number, string>;
export declare const LIFT_TO_ALTER: Record<string, number>;
/** The first spelling of each alter, as homr writes it. */
export declare const ALTER_TO_ACCIDENTAL: Record<number, string>;
export declare const BAR_STYLES: Record<string, string>;
/** A lookup that fails as a Python dict does when the key is missing, instead of giving undefined. */
export declare function at<V>(table: Record<string | number, V>, key: string | number): V;
