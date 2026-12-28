/**
 * A small ElementTree, for building MusicXML in a worker, where there is no DOM. serialize writes what Python's
 * ElementTree.write(..., encoding="unicode") writes.
 */
export declare class Element {
    tag: string;
    attrib: Record<string, string>;
    text: string | null;
    tail: string | null;
    children: Element[];
    constructor(tag: string, attrib?: Record<string, string>);
    append(child: Element): void;
    remove(child: Element): void;
    get(name: string): string | undefined;
    set(name: string, value: string): void;
    /** Every element below, and this one, in document order; only those with the tag when given. */
    iter(tag?: string): Generator<Element>;
    /** ElementTree paths: "a/b", "*", "." and ".//a". */
    findall(path: string): Element[];
    find(path: string): Element | undefined;
    findtext(path: string, fallback?: string): string;
}
/** The tag of comments, as ElementTree's Comment. */
export declare const COMMENT = "!--";
export declare const comment: (text: string) => Element & {
    text: string;
};
export declare function subElement(parent: Element, tag: string, attrib?: Record<string, string>): Element;
export declare function serialize(root: Element, { declaration }?: {
    declaration?: boolean | undefined;
}): string;
