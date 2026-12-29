import * as constants from './constants.js';
import { cv, mat, matVector, withMats } from './cv.js';
import { cropImageAndReturnNewTop } from './imageUtils.js';
import { readNumbers } from './numberRecognition.js';
import { chain, undoCrop, undoResize } from './pointMapping.js';
import { mean, pyInt, pyRound } from './python.js';
import { dewarpStaffImage } from './staffDewarping.js';
import { predictBest } from './staffParsingTromr.js';
import { StaffRegions } from './staffRegions.js';
import { layoutOf } from './systemRepair.js';
import { EncodedSymbol, nonote, removeDuplicatedSymbols } from './transformer/vocabulary.js';
import { restoreUnmarkedTriplets } from './tripletRestoration.js';
/** The transformer's canvas. */
export const TR_OMR_MAX_HEIGHT = 256;
export const TR_OMR_MAX_WIDTH = 1280;
/** [width, height] that fit the canvas, keeping the aspect ratio. */
export function getTrOmrCanvasSize(height, width, marginTop = 0, marginBottom = 0) {
    const maxHeight = TR_OMR_MAX_HEIGHT - marginTop - marginBottom;
    const ratio = maxHeight / TR_OMR_MAX_WIDTH;
    if (height / width > ratio)
        return [pyInt((width / height) * maxHeight), maxHeight];
    return [TR_OMR_MAX_WIDTH, pyInt((height / width) * TR_OMR_MAX_WIDTH)];
}
const canvasYOffset = (resizedHeight, marginTop = 0, marginBottom = 0) => Math.floor((TR_OMR_MAX_HEIGHT - marginTop - marginBottom - resizedHeight) / 2) + marginTop;
/** cv2.resize with the default linear interpolation. */
function resize(image, width, height) {
    return withMats((keep) => {
        const src = keep(mat(image.height, image.width, cv().CV_8UC1));
        src.data.set(image.data);
        const out = keep(mat());
        cv().resize(src, out, new (cv().Size)(width, height), 0, 0, cv().INTER_LINEAR);
        return { width, height, channels: 1, data: out.data.slice() };
    });
}
/** The image resized to the canvas size, on a white canvas, centred vertically. */
export function centerImageOnCanvas(image, [width, height], marginTop = 0, marginBottom = 0) {
    const resized = resize(image, width, height);
    const data = new Uint8Array(TR_OMR_MAX_HEIGHT * TR_OMR_MAX_WIDTH).fill(255);
    const yOffset = canvasYOffset(resized.height, marginTop, marginBottom);
    for (let y = 0; y < resized.height; y++) {
        const row = y + yOffset;
        if (row < 0 || row >= TR_OMR_MAX_HEIGHT)
            continue;
        const w = Math.min(resized.width, TR_OMR_MAX_WIDTH);
        data.set(resized.data.subarray(y * resized.width, y * resized.width + w), row * TR_OMR_MAX_WIDTH);
    }
    return { width: TR_OMR_MAX_WIDTH, height: TR_OMR_MAX_HEIGHT, channels: 1, data };
}
export const addImageIntoTrOmrCanvas = (image) => centerImageOnCanvas(image, getTrOmrCanvasSize(image.height, image.width));
/** Paints white the big dark areas at the edges, such as the shadow of a book's spine. */
export function removeBlackContoursAtEdgesOfImage(gray, unitSize) {
    return withMats((keep) => {
        const src = keep(mat(gray.height, gray.width, cv().CV_8UC1));
        src.data.set(gray.data);
        const thresh = keep(mat());
        cv().threshold(src, thresh, 97, 255, cv().THRESH_BINARY);
        const inverted = thresh.data.map((v) => 255 - v);
        const invertedMat = keep(mat(gray.height, gray.width, cv().CV_8UC1));
        invertedMat.data.set(inverted);
        const contours = keep(matVector());
        cv().findContours(invertedMat, contours, keep(mat()), cv().RETR_TREE, cv().CHAIN_APPROX_SIMPLE);
        const threshold = constants.blackSpotRemovalThreshold(unitSize);
        const data = gray.data.slice();
        for (let i = 0; i < contours.size(); i++) {
            const { x, y, width: w, height: h } = cv().boundingRect(keep(contours.get(i)));
            if (w < threshold || h < threshold)
                continue;
            if (!(x === 0 || y === 0 || x + w === gray.width || y + h === gray.height))
                continue;
            const region = [];
            for (let yy = y; yy < y + h; yy++)
                for (let xx = x; xx < x + w; xx++)
                    region.push(inverted[yy * gray.width + xx]);
            if (mean(region) < 127)
                continue;
            for (let yy = y; yy < y + h; yy++)
                data.fill(255, yy * gray.width + x, yy * gray.width + x + w);
        }
        return { ...gray, data };
    });
}
function calculateRegion(staff, regions) {
    const unit = staff.averageUnitSize;
    return [
        pyInt(staff.minX - 2 * unit),
        pyInt(Math.max(staff.minY - 4 * unit, regions.getStartOfClosestStaffAbove(staff))),
        pyInt(staff.maxX + 2 * unit),
        pyInt(Math.min(staff.maxY + 4 * unit, regions.getStartOfClosestStaffBelow(staff))),
    ];
}
/**
 * The staff image for the transformer, the staff in that image's coordinates, and a mapping from that image back to
 * the page.
 */
export function prepareStaffImage(staff, page, regions) {
    const region = calculateRegion(staff, regions);
    const dimensions = getTrOmrCanvasSize(region[3] - region[1], region[2] - region[0]);
    const scaling = dimensions[1] / (region[3] - region[1]);
    let image = resize(page, pyInt(page.width * scaling), pyInt(page.height * scaling));
    const undoScaling = undoResize([page.height, page.width], [image.height, image.width]);
    const scaled = region.map((v) => pyRound(v * scaling));
    const step1 = [scaled[0] - 10, scaled[1] - 50, scaled[2] + 10, scaled[3] + 50];
    const [cropped, topLeft] = cropImageAndReturnNewTop(image, step1[0], step1[1], step1[2], step1[3]);
    image = cropped;
    const undoCrop1 = undoCrop(topLeft[0], topLeft[1]);
    const step2 = [scaled[0] - topLeft[0], scaled[1] - topLeft[1], scaled[2] - topLeft[0], scaled[3] - topLeft[1]];
    const offset = [topLeft[0] / scaling, topLeft[1] / scaling];
    let moved = staff.transformCoordinates(([x, y]) => [(x - offset[0]) * scaling, (y - offset[1]) * scaling]);
    const dewarp = dewarpStaffImage(image, moved);
    image = dewarp.dewarp(image);
    const [recropped, secondTop] = cropImageAndReturnNewTop(image, step2[0], step2[1], step2[2], step2[3]);
    image = recropped;
    const undoCrop2 = undoCrop(secondTop[0], secondTop[1]);
    image = removeBlackContoursAtEdgesOfImage(image, moved.averageUnitSize);
    const before = [image.height, image.width];
    image = centerImageOnCanvas(image, dimensions);
    const content = [dimensions[1], dimensions[0]];
    const yOffset = canvasYOffset(content[0]);
    const toPage = chain(undoCrop(0, -yOffset), undoResize(before, content), undoCrop2, dewarp.undewarpPoint, undoCrop1, undoScaling);
    const scaleX = content[1] / before[1];
    const scaleY = content[0] / before[0];
    moved = moved.transformCoordinates((point) => {
        const [x, y] = dewarp.dewarpPoint(point);
        return [(x - secondTop[0]) * scaleX, (y - secondTop[1]) * scaleY + yOffset];
    });
    return { image, staff: moved, toPage };
}
/** The staffs of the layout which a system's staffs are; null if that isn't unique. */
function slotsInLayout(row, layout) {
    const matches = [];
    const choose = (start, picked) => {
        if (picked.length === row.length) {
            if (picked.every((slot, k) => layout[slot] === row[k]))
                matches.push([...picked]);
            return;
        }
        for (let i = start; i < layout.length; i++)
            choose(i + 1, [...picked, i]);
    };
    choose(0, []);
    return matches.length === 1 ? matches[0] : null;
}
/** For every system, the parts its staffs belong to: the staffs of the largest system. */
export function assignParts(staffs) {
    const key = (l) => l.map(Number).join('');
    const layouts = new Map(staffs.map((row) => [key(layoutOf(row)), layoutOf(row)]));
    const largest = [...layouts.values()].reduce((a, b) => (b.length > a.length ? b : a));
    if ([...layouts.values()].some((l) => l.length === largest.length && key(l) !== key(largest)))
        return null;
    const result = [];
    for (const row of staffs) {
        const slots = slotsInLayout(layoutOf(row), largest);
        if (slots === null)
            return null;
        result.push(slots);
    }
    return result;
}
/** The order parse_staffs reads staffs in: voice by voice, system by system. */
export function readingOrder(input) {
    let staffs = input;
    let parts = staffs.map((row) => row.staffs.map((_, i) => i));
    if (new Set(staffs.map((s) => s.staffs.length)).size > 1) {
        // Voices are read across systems; a system with fewer staffs hides some.
        const assigned = assignParts(staffs);
        if (assigned === null) {
            staffs = staffs.flatMap((s) => s.breakApart());
            parts = staffs.map(() => [0]);
        }
        else
            parts = assigned;
    }
    const voices = Math.max(...staffs.map((s) => s.staffs.length));
    const order = [];
    for (let voice = 0; voice < voices; voice++)
        for (const [staffIndex, row] of staffs.entries()) {
            if (!parts[staffIndex].includes(voice))
                continue;
            order.push({ staffIndex, voice, staff: row.staffs[parts[staffIndex].indexOf(voice)] });
        }
    return { staffs, parts, order };
}
function symbolCenter(symbol) {
    const c = symbol.coordinates;
    if (c === null || symbol.rhythm.startsWith('chord'))
        return null;
    const values = Array.isArray(c) ? c : Array.from(c.data, Number);
    if (values.length < 2 || Number.isNaN(values[0]) || Number.isNaN(values[1]))
        return null;
    return [values[0], values[1]];
}
/** Reads one staff, once encoded: the decoder, the numbers, and where each symbol is in the input image. */
async function readEncoded(prepared, context, models, pageToInputImage) {
    let result = predictBest(await models.staff2score.decode(context), prepared.staff);
    result = await readNumbers(prepared.image, result, prepared.staff, models.numbers);
    for (const symbol of result) {
        const center = symbolCenter(symbol);
        if (center !== null)
            symbol.imageCoordinates = pageToInputImage(prepared.toPage(center));
    }
    return result;
}
const startsWithAny = (text, prefixes) => prefixes.some((p) => text.startsWith(p));
/** The clefs, keys or time signatures (by prefix) before the first note or rest, with the chords joining them. */
export function leadingSigns(symbols, prefixes) {
    const result = [];
    for (const symbol of symbols) {
        if (startsWithAny(symbol.rhythm, ['note', 'rest', 'measureRest']) || symbol.rhythm.includes('barline'))
            break;
        if (startsWithAny(symbol.rhythm, prefixes)) {
            const last = result[result.length - 1];
            if (last && startsWithAny(last.rhythm, prefixes) && [last, symbol].some((r) => r.rhythm.startsWith('clef')))
                result.push(new EncodedSymbol('chord'));
            result.push(symbol);
        }
    }
    return result;
}
/** Rests for a hidden staff: one per measure of a shown staff, with the same bar lines, clefs, key and time. */
export function measureRestsLike(symbols, isGrandstaff, clefs = null) {
    const positions = isGrandstaff ? ['upper', 'lower'] : ['upper'];
    const result = [...(clefs ?? [])];
    result.push(...leadingSigns(symbols, ['keySignature', 'timeSignature']).filter((s) => s.rhythm !== 'chord'));
    let inMeasure = false;
    for (const symbol of symbols) {
        if (startsWithAny(symbol.rhythm, ['note', 'rest']) && !inMeasure) {
            positions.forEach((position, i) => {
                if (i > 0)
                    result.push(new EncodedSymbol('chord'));
                result.push(new EncodedSymbol('measureRest', nonote, nonote, nonote, nonote, position));
            });
            inMeasure = true;
        }
        else if (symbol.rhythm.includes('barline') || symbol.rhythm.includes('repeat')) {
            result.push(new EncodedSymbol(symbol.rhythm));
            inMeasure = false;
        }
    }
    return result;
}
const cleanUpVoice = (symbols) => restoreUnmarkedTriplets(removeDuplicatedSymbols(symbols));
/** Joins the staffs' readings into voices, as the second half of parse_staffs. */
export function assembleVoices(results, parts, layout, voices) {
    const key = (staffIndex, voice) => `${staffIndex},${voice}`;
    const sortedKeys = [...results.keys()]
        .map((k) => k.split(',').map(Number))
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const result = [];
    for (let voice = 0; voice < voices; voice++) {
        const forVoice = [];
        for (const [staffIndex, slots] of parts.entries()) {
            let symbols = results.get(key(staffIndex, voice));
            const shown = slots.filter((v) => results.has(key(staffIndex, v))).map((v) => results.get(key(staffIndex, v)));
            if (!slots.includes(voice) && shown.length > 0) {
                const first = sortedKeys.find(([, v]) => v === voice);
                const clefs = first ? leadingSigns(results.get(key(first[0], first[1])), ['clef']) : null;
                symbols = measureRestsLike(shown[0], layout[voice], clefs);
            }
            if (symbols === undefined)
                continue;
            forVoice.push(...symbols, new EncodedSymbol('newline'));
        }
        result.push(cleanUpVoice(forVoice));
    }
    return result;
}
/** Straightens each staff and reads it; returns the symbols of each voice. */
export async function parseStaffs(input, page, models, pageToInputImage = (p) => p) {
    const { staffs, parts, order } = readingOrder(input);
    const voices = Math.max(...staffs.map((s) => s.staffs.length));
    const layout = layoutOf(staffs.find((row) => row.staffs.length === voices));
    const regions = new StaffRegions(staffs);
    const results = new Map();
    // All staffs go through the encoder before any goes through the decoder, so that the two needn't be in memory
    // together; what waits in between is 2.5 MB a staff.
    const encoded = [];
    for (const { staffIndex, voice, staff } of order) {
        const prepared = prepareStaffImage(staff, page, regions);
        encoded.push({ staffIndex, voice, prepared, context: await models.staff2score.encode(prepared.image) });
    }
    await models.unload?.('encoder');
    for (const { staffIndex, voice, prepared, context } of encoded) {
        const result = await readEncoded(prepared, context, models, pageToInputImage);
        if (result.length)
            results.set(`${staffIndex},${voice}`, result);
    }
    return assembleVoices(results, parts, layout, voices);
}
