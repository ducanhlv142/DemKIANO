import type { Image } from './image.ts';
export declare function calcTargetImageSize(width: number, height: number): [number, number];
export declare function resizeImage(image: Image): Image;
/** Pillow's ImagingResample with the bicubic filter and the whole image as the box. */
export declare function resample(image: Image, width: number, height: number): Image;
