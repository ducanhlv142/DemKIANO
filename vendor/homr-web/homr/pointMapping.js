export const identity = (point) => point;
/** The inverse of cropping an image at the top left corner (x, y). */
export const undoCrop = (x, y) => (point) => [point[0] + x, point[1] + y];
/** The inverse of resizing; shapes are NumPy's (height, width, ...). */
export function undoResize(shapeBefore, shapeAfter) {
    const scaleX = shapeAfter[1] / shapeBefore[1];
    const scaleY = shapeAfter[0] / shapeBefore[0];
    return (point) => [point[0] / scaleX, point[1] / scaleY];
}
/** Applies the mappings in order: list the inverse of the last transformation first. */
export const chain = (...mappings) => (point) => mappings.reduce((p, m) => m(p), point);
