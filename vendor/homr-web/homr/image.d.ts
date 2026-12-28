export interface Image {
    width: number;
    height: number;
    channels: 1 | 3;
    data: Uint8Array;
}
/** A Mat holding a copy of the image. */
export declare function toMat(image: Image): any;
/** A copy of an 8-bit Mat's pixels. */
export declare function fromMat(m: {
    rows: number;
    cols: number;
    channels(): number;
    data: Uint8Array;
}): Image;
/** BGR from the RGBA of a canvas or decoded PNG, as cv2.imread reads a page. */
export declare function bgr(rgba: {
    width: number;
    height: number;
    data: ArrayLike<number>;
}): Image;
