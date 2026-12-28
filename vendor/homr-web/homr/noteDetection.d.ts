import { BoundingEllipse, type RotatedBoundingBox } from './boundingBoxes.ts';
import type { Image } from './image.ts';
import { type HomrEnum, Note, type Staff } from './model.ts';
export declare class NoteheadWithStem {
    notehead: BoundingEllipse;
    stem: RotatedBoundingBox | null;
    stemDirection: HomrEnum | null;
    constructor(notehead: BoundingEllipse, stem: RotatedBoundingBox | null, stemDirection?: HomrEnum | null);
}
/** Pairs noteheads with their stems, which tells stems apart from bar lines. */
export declare function combineNoteheadsWithStems(noteheads: BoundingEllipse[], stems: RotatedBoundingBox[]): NoteheadWithStem[];
export declare function addNotesToStaffs(staffs: Staff[], noteheads: NoteheadWithStem[], notehead: Image): Note[];
