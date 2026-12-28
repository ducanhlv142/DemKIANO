import { type BoundingEllipse, type RotatedBoundingBox } from './boundingBoxes.ts';
import { type InputPredictions } from './model.ts';
export declare class PredictedSymbols {
    noteheads: BoundingEllipse[];
    staffFragments: RotatedBoundingBox[];
    clefsKeys: RotatedBoundingBox[];
    stemsRest: RotatedBoundingBox[];
    barLines: RotatedBoundingBox[];
    constructor(noteheads: BoundingEllipse[], staffFragments: RotatedBoundingBox[], clefsKeys: RotatedBoundingBox[], stemsRest: RotatedBoundingBox[], barLines: RotatedBoundingBox[]);
}
export declare function predictSymbols(predictions: InputPredictions): PredictedSymbols;
