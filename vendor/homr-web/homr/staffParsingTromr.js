import { isUpperOrHasNoPosition } from './transformer/vocabulary.js';
/** Without a grand staff, symbols the transformer put on a lower staff are left out. */
export const predictBest = (symbols, staff) => staff.isGrandstaff ? symbols : symbols.filter((s) => isUpperOrHasNoPosition(s.position));
export async function parseStaffTromr(model, staff, image) {
    return predictBest(await model.predict(image), staff);
}
