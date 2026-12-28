import { type Image } from './homr/image.ts';
import { type TextItem } from './homr/layout.ts';
export declare const LIMITS: {
    /** Bytes in one file. */
    fileBytes: number;
    /** Pages in one read, across all files. */
    pages: number;
    /** The longest side a page is drawn at, in pixels; A4 at 300 dpi is 3508. */
    longSide: number;
    /**
     * A picture with more pixels than this is refused rather than decoded, and so is a PDF with an image of more pixels
     * than this: an A3 page scanned at 600 dpi is about 70 million.
     */
    sourcePixels: number;
};
/** The resolution PDF pages are drawn at, as homr's reference pages were. */
export declare const DPI = 300;
export interface DrawnPage {
    /** Which file, counting from 1. */
    file: number;
    /** Which page of that file, counting from 1. */
    page: number;
    image: Image;
    /** The size before it was scaled down to LIMITS.longSide. */
    scaledFrom?: [number, number];
    /** The words of a PDF page; none for pictures and for scans without a text layer. */
    text?: TextItem[];
}
interface Options {
    /** The URL of the PDF.js assets of homr-web, ending in a slash. */
    assets: string;
    signal?: AbortSignal;
}
/** The size that fits within LIMITS.longSide, and whether it had to be scaled. */
export declare function fitted(width: number, height: number): [number, number, boolean];
/**
 * Opens a PDF in the same way for drawing and for counting pages. The warnings of PDF.js are watched until `close`;
 * those other than about removed images are still written to the console of the worker.
 */
export declare function openPdf(getDocument: typeof import('pdfjs-dist').getDocument, bytes: Uint8Array, assets: string): {
    task: import("pdfjs-dist/types/src/display/api").PDFDocumentLoadingTask;
    close: () => Promise<void>;
};
/** Every page of the files, in order, one at a time. */
export declare function drawPages(files: Blob[], options: Options): AsyncGenerator<DrawnPage>;
/** How many pages the files have, for progress: PDFs are opened only to count them; a file that can't be opened counts 1. */
export declare function countPages(files: Blob[], { assets }: Pick<Options, 'assets'>): Promise<number>;
export {};
