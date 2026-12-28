/** NumPy functions homr uses, computed as NumPy computes them. */
/** np.interp: piecewise linear, constant beyond the ends, as numpy's arr_interp. */
export declare function interp(x: number, xp: readonly number[], fp: readonly number[]): number;
/** np.linspace(start, stop, n): steps from the start, the last value exactly the stop. */
export declare function linspace(start: number, stop: number, n: number): number[];
/** np.polyfit(x, y, 1): the least squares line, [slope, intercept]. NumPy solves it by SVD; this by the normal
 * equations on the same scaled columns, which differs only in the last bits. */
export declare function polyfitLine(x: readonly number[], y: readonly number[]): [number, number];
