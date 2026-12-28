// Ported from homr (https://github.com/liebharc/homr), homr/main.py (PredictedSymbols, predict_symbols), AGPL-3.0
// with homr's exception.
import { prepareBarLineImage } from './barLineDetection.js';
import { createBoundingEllipses, createRotatedBoundingBoxes, } from './boundingBoxes.js';
import { registerClass } from './model.js';
export class PredictedSymbols {
    noteheads;
    staffFragments;
    clefsKeys;
    stemsRest;
    barLines;
    constructor(noteheads, staffFragments, clefsKeys, stemsRest, barLines) {
        this.noteheads = noteheads;
        this.staffFragments = staffFragments;
        this.clefsKeys = clefsKeys;
        this.stemsRest = stemsRest;
        this.barLines = barLines;
    }
}
registerClass('PredictedSymbols', PredictedSymbols);
export function predictSymbols(predictions) {
    const noteheads = createBoundingEllipses(predictions.notehead, { minSize: [4, 4] });
    const staffFragments = createRotatedBoundingBoxes(predictions.staff, {
        skipMerging: true,
        minSize: [5, 1],
        maxSize: [10000, 100],
    });
    const clefsKeys = createRotatedBoundingBoxes(predictions.clefsKeys, { minSize: [20, 40], maxSize: [1000, 1000] });
    const stemsRest = createRotatedBoundingBoxes(predictions.stemsRest);
    const barLineImage = prepareBarLineImage(predictions.stemsRest);
    const barLines = createRotatedBoundingBoxes(barLineImage, { skipMerging: true, minSize: [1, 5] });
    return new PredictedSymbols(noteheads, staffFragments, clefsKeys, stemsRest, barLines);
}
