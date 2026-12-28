import type { Image } from './image.ts';
/** A copy of part of an image. NumPy gives a view; nothing in homr writes through these views. */
export declare function cropImageAndReturnNewTop(image: Image, x1: number, y1: number, x2: number, y2: number): [Image, [number, number]];
export declare const cropImage: (image: Image, x1: number, y1: number, x2: number, y2: number) => Image;
/** image[top:bottom, left:right], with NumPy's clipping of the ends. */
export declare function slice(image: Image, left: number, top: number, right: number, bottom: number): Image;
