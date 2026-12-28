// Ported from homr (https://github.com/liebharc/homr), homr/main.py (detect_single_staffs), AGPL-3.0 with homr's
// exception. The staffs of a page, with their bar lines and notes, before they are grouped into systems.
import { addBarLinesToStaffs, detectBarLines } from './barLineDetection.js';
import { addNotesToStaffs, combineNoteheadsWithStems } from './noteDetection.js';
import { median } from './python.js';
import { breakWideFragments, detectStaff, estimateUnitSizeFromClefs } from './staffDetection.js';
import { predictSymbols } from './symbols.js';
/** The page has no staff. */
export class NoStaffDetectedError extends Error {
    name = 'NoStaffDetectedError';
}
/** The rest of detect_single_staffs, from the symbols on: predictSymbols and breakWideFragments come first. */
export function staffsFromSymbols(predictions, symbols) {
    const noteheadsWithStems = combineNoteheadsWithStems(symbols.noteheads, symbols.stemsRest);
    let averageNoteHeadHeight;
    if (noteheadsWithStems.length > 0)
        averageNoteHeadHeight = median(noteheadsWithStems.map((n) => n.notehead.size[1]));
    else {
        const unitSize = estimateUnitSizeFromClefs(symbols.staffFragments, symbols.clefsKeys);
        if (unitSize === null)
            throw new NoStaffDetectedError('No noteheads or clefs found');
        averageNoteHeadHeight = unitSize;
    }
    const noteheads = noteheadsWithStems.map((n) => n.notehead);
    const stems = noteheadsWithStems.flatMap((n) => (n.stem === null ? [] : [n.stem]));
    const barLinesOrRests = symbols.barLines.filter((line) => !line.isOverlappingWithAny(noteheads) && !line.isOverlappingWithAny(stems));
    const barLineBoxes = detectBarLines(barLinesOrRests, averageNoteHeadHeight);
    const staffs = detectStaff(predictions.staff, symbols.staffFragments, symbols.clefsKeys, barLineBoxes, predictions.symbols);
    if (staffs.length === 0)
        throw new NoStaffDetectedError('No staffs found');
    addBarLinesToStaffs(staffs, barLineBoxes);
    const notes = addNotesToStaffs(staffs, noteheadsWithStems, predictions.notehead);
    return { noteheadsWithStems, barLineBoxes, staffs, notes };
}
export function detectSingleStaffs(predictions) {
    const symbols = predictSymbols(predictions);
    symbols.staffFragments = breakWideFragments(symbols.staffFragments);
    return staffsFromSymbols(predictions, symbols);
}
