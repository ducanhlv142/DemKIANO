/**
 * Python's and NumPy's rules for numbers and sorting, where they differ from JavaScript's, so that the port
 * computes exactly what homr computes.
 */
/** Python's round(): halves go to the even neighbour. With digits, rounds the scaled value the same way. */
export declare function pyRound(x: number, digits?: number): number;
/** Python's a // b: towards minus infinity. */
export declare const floorDiv: (a: number, b: number) => number;
/** Python's int(x) for a float: towards zero. */
export declare const pyInt: (x: number) => number;
/** NumPy's median: the middle value, or the mean of the two middle values. */
export declare function median(values: readonly number[]): number;
/** NumPy's sum of float64 values: pairwise, in blocks of eight, as numpy's pairwise_sum adds them. */
export declare function npSum(values: ArrayLike<number>, from?: number, n?: number): number;
/** NumPy's mean: its pairwise sum, divided by the count. */
export declare const mean: (values: ArrayLike<number>) => number;
/** NumPy's std: the square root of the mean squared distance from the mean, each sum pairwise. */
export declare function std(values: ArrayLike<number>): number;
/** The indices that sort the values, keeping equal values in their order. */
export declare const stableArgsort: (values: readonly number[]) => number[];
