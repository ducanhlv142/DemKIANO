/**
 * A small ElementTree, for building MusicXML in a worker, where there is no DOM. serialize writes what Python's
 * ElementTree.write(..., encoding="unicode") writes.
 */
export class Element {
    tag;
    attrib;
    text = null;
    tail = null;
    children = [];
    constructor(tag, attrib = {}) {
        this.tag = tag;
        this.attrib = attrib;
    }
    append(child) {
        this.children.push(child);
    }
    remove(child) {
        const index = this.children.indexOf(child);
        if (index < 0)
            throw new Error('Element.remove(x): x not in list');
        this.children.splice(index, 1);
    }
    get(name) {
        return this.attrib[name];
    }
    set(name, value) {
        this.attrib[name] = value;
    }
    /** Every element below, and this one, in document order; only those with the tag when given. */
    *iter(tag) {
        if (!tag || tag === '*' || this.tag === tag)
            yield this;
        for (const child of this.children)
            yield* child.iter(tag);
    }
    /** ElementTree paths: "a/b", "*", "." and ".//a". */
    findall(path) {
        let current = [this];
        for (const [i, step] of path.split('/').entries()) {
            if (step === '.' && i === 0)
                continue;
            if (step === '') {
                current = current.flatMap((e) => [...e.iter()]);
                continue;
            }
            current = current.flatMap((e) => e.children.filter((c) => step === '*' || c.tag === step));
        }
        return current;
    }
    find(path) {
        return this.findall(path)[0];
    }
    findtext(path, fallback = '') {
        const found = this.find(path);
        return found ? (found.text ?? '') : fallback;
    }
}
/** The tag of comments, as ElementTree's Comment. */
export const COMMENT = '!--';
export const comment = (text) => Object.assign(new Element(COMMENT), { text });
export function subElement(parent, tag, attrib = {}) {
    const child = new Element(tag, attrib);
    parent.append(child);
    return child;
}
const escapeText = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeAttribute = (text) => escapeText(text).replace(/"/g, '&quot;').replace(/\r/g, '&#13;').replace(/\n/g, '&#10;').replace(/\t/g, '&#09;');
function write(element, out) {
    if (element.tag === COMMENT) {
        out.push(`<!--${element.text ?? ''}-->`);
        if (element.tail)
            out.push(escapeText(element.tail));
        return;
    }
    out.push(`<${element.tag}`);
    for (const [name, value] of Object.entries(element.attrib))
        out.push(` ${name}="${escapeAttribute(value)}"`);
    if (element.text || element.children.length) {
        out.push('>');
        if (element.text)
            out.push(escapeText(element.text));
        for (const child of element.children)
            write(child, out);
        out.push(`</${element.tag}>`);
    }
    else
        out.push(' />');
    if (element.tail)
        out.push(escapeText(element.tail));
}
export function serialize(root, { declaration = false } = {}) {
    const out = declaration ? ["<?xml version='1.0' encoding='utf-8'?>\n"] : [];
    write(root, out);
    return out.join('');
}
