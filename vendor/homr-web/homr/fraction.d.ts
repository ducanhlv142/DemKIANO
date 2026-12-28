export declare class Fraction {
    readonly numerator: number;
    readonly denominator: number;
    constructor(numerator: number, denominator?: number);
    static readonly ZERO: Fraction;
    add: (o: Fraction) => Fraction;
    sub: (o: Fraction) => Fraction;
    mul: (o: Fraction) => Fraction;
    div: (o: Fraction) => Fraction;
    abs: () => Fraction;
    compare: (o: Fraction) => number;
    equals: (o: Fraction) => boolean;
    valueOf: () => number;
    /** As Python prints it, for keys and messages. */
    toString: () => string;
}
export declare const sumFractions: (values: Fraction[]) => Fraction;
export declare const maxFraction: (values: Fraction[]) => Fraction;
export declare const minFraction: (values: Fraction[]) => Fraction;
