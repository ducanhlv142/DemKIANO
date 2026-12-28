import { type Image } from './image.ts';
/** Crops to the paper, and returns the top left corner of the crop in the image. */
export declare function autocropWithOffset(image: Image): {
    image: Image;
    topLeft: [number, number];
};
