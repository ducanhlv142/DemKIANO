// Ported from homr (https://github.com/liebharc/homr), homr/staff_detection.py, AGPL-3.0 with homr's exception.
import { contourOf, createRotatedBoundingBox, minAreaRect, RotatedBoundingBox, touchCandidates, } from './boundingBoxes.js';
import * as constants from './constants.js';
import { cv, mat, withMats } from './cv.js';
import { findPeaks } from './findPeaks.js';
import { fromMat, toMat } from './image.js';
import { Staff, StaffPoint } from './model.js';
import { floorDiv, mean, median, pyInt, pyRound, std } from './python.js';
/** Thickens lines with a small ellipse, and makes the mask 0 and 1 again. */
export function makeLinesStronger(image, kernelSize) {
    return withMats((keep) => {
        const kernel = keep(cv().getStructuringElement(cv().MORPH_ELLIPSE, new (cv().Size)(kernelSize[0], kernelSize[1])));
        const dilated = keep(mat());
        cv().dilate(keep(toMat(image)), dilated, kernel, new (cv().Point)(-1, -1), 1, cv().BORDER_CONSTANT, cv().morphologyDefaultBorderValue());
        const out = keep(mat());
        cv().threshold(dilated, out, 0.1, 1, cv().THRESH_BINARY);
        return fromMat(out);
    });
}
/**
 * Splits wide fragments, which are often curved and get filtered later, into parts that follow the curve better.
 */
export function breakWideFragments(fragments, limit = 100) {
    const result = [];
    const point = (contour, i) => [contour[i * 2], contour[i * 2 + 1]];
    for (const fragment of fragments) {
        let remaining = fragment;
        while (remaining.size[0] > limit) {
            const data = remaining.contours.data;
            const points = Array.from({ length: data.length / 2 }, (_, i) => point(data, i));
            const minX = Math.min(...points.map(([x]) => x));
            const byX = (a, b) => a[0] - b[0];
            const left = points.filter(([x]) => x < minX + limit).sort(byX);
            const right = points.filter(([x]) => x >= minX + limit).sort(byX);
            if (left.length === 0 || right.length === 0)
                break;
            // The parts stay connected: each gets the other's nearest point. As homr does, the right part gets its own
            // first point again, which the left part has just taken.
            left.push(right[0]);
            right.push(left[left.length - 1]);
            result.push(createRotatedBoundingBox(contourOf(Int32Array.from(left.flat())), remaining.debugId));
            remaining = createRotatedBoundingBox(contourOf(Int32Array.from(right.flat())), remaining.debugId);
        }
        result.push(remaining);
    }
    return result;
}
/** A Python range, as the numbers it yields. */
const range = (start, stop, step = 1) => {
    const out = [];
    for (let i = start; step > 0 ? i < stop : i > stop; i += step)
        out.push(i);
    return out;
};
/** Python's set of boxes, which compares them by value. */
const keys = (boxes) => new Set(boxes.map((b) => b.key));
const isSubset = (a, b) => [...a].every((k) => b.has(k));
export class StaffLineSegment {
    debugId;
    staffFragments;
    minX;
    maxX;
    minY;
    maxY;
    constructor(debugId, staffFragments) {
        this.debugId = debugId;
        this.staffFragments = [...staffFragments].sort((a, b) => a.box[0][0] - b.box[0][0]);
        this.minX = Math.min(...staffFragments.map((l) => l.center[0] - l.size[0] / 2));
        this.maxX = Math.max(...staffFragments.map((l) => l.center[0] + l.size[0] / 2));
        this.minY = Math.min(...staffFragments.map((l) => l.center[1] - l.size[1] / 2));
        this.maxY = Math.max(...staffFragments.map((l) => l.center[1] + l.size[1] / 2));
    }
    merge(other) {
        const lines = [...this.staffFragments];
        const known = keys(lines);
        for (const fragment of other.staffFragments)
            if (!known.has(fragment.key)) {
                lines.push(fragment);
                known.add(fragment.key);
            }
        return new StaffLineSegment(this.debugId, lines);
    }
    getAt(x) {
        const tolerance = constants.staffLineSegmentXTolerance;
        for (const f of this.staffFragments)
            if (x >= f.center[0] - f.size[0] / 2 - tolerance && x <= f.center[0] + f.size[0] / 2 + tolerance)
                return f;
        return null;
    }
    isOverlapping(other) {
        return this.staffFragments.some((line) => other.staffFragments.some((o) => line.isOverlapping(o)));
    }
}
/** Five parallel lines which, by a symbol on them, are likely a staff: where building a staff starts. */
export class StaffAnchor {
    staffLines;
    symbol;
    unitSizes;
    averageUnitSize;
    maxY;
    minY;
    zone;
    constructor(staffLines, symbol) {
        this.staffLines = staffLines;
        this.symbol = symbol;
        const ys = staffLines.map((l) => l.staffFragments[0].getCenterExtrapolated(symbol.center[0])).sort((a, b) => a - b);
        this.unitSizes = ys.slice(1).map((y, i) => Math.abs(y - ys[i]));
        this.averageUnitSize = this.unitSizes.length === 0 ? 0 : mean(this.unitSizes);
        this.maxY = Math.max(...staffLines.map((l) => l.maxY));
        this.minY = Math.min(...staffLines.map((l) => l.minY));
        const ledgerLines = 5;
        this.zone = [
            pyInt(this.minY - ledgerLines * this.averageUnitSize),
            pyInt(this.maxY + ledgerLines * this.averageUnitSize),
        ];
    }
}
function allContours(lines) {
    const parts = lines.flatMap((l) => l.staffFragments.map((f) => f.contours.data));
    const data = new Int32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const part of parts) {
        data.set(part, at);
        at += part.length;
    }
    return data;
}
/** A staff made of the parts found on the image, with gaps, its lines starting and ending differently. */
export class RawStaff extends RotatedBoundingBox {
    staffId;
    lines;
    anchors;
    minX;
    maxX;
    minY;
    maxY;
    constructor(staffId, lines, anchors) {
        const points = allContours(lines);
        const contour = { shape: [points.length / 2, 2], dtype: 'int32', data: points };
        super(minAreaRect(contourOf(points)), contour, staffId);
        this.staffId = staffId;
        this.lines = lines;
        this.anchors = anchors;
        this.minX = this.center[0] - this.size[0] / 2;
        this.maxX = this.center[0] + this.size[0] / 2;
        this.minY = this.center[1] - this.size[1] / 2;
        this.maxY = this.center[1] + this.size[1] / 2;
    }
    merge(other) {
        return new RawStaff(this.staffId, this.lines.map((line, i) => other.lines[i].merge(line)), [...this.anchors, ...other.anchors]);
    }
}
class StaffDraft {
    staffId;
    lines;
    anchors;
    constructor(staffId, lines, anchors) {
        this.staffId = staffId;
        this.lines = lines;
        this.anchors = anchors;
    }
    merge(other) {
        return new StaffDraft(this.staffId, this.lines.map((line, i) => other.lines[i].merge(line)), [...this.anchors, ...other.anchors]);
    }
}
function getStaffForAnchor(anchor, staffs) {
    for (const staff of staffs)
        for (const [i, line] of anchor.staffLines.entries())
            if (isSubset(keys(line.staffFragments), keys(staff.lines[i].staffFragments)))
                return staff;
    return null;
}
/** Builds lines from fragments, then the staffs whose lines go through the anchors. */
export function findRawStaffsByConnectingLineFragments(anchors, fragments) {
    let staffs = [];
    let staffId = 0;
    for (const anchor of anchors) {
        const existing = getStaffForAnchor(anchor, staffs);
        const inZone = fragments.filter((f) => f.center[1] >= anchor.zone[0] && f.center[1] <= anchor.zone[1]);
        const connected = connectStaffLines(inZone, anchor.averageUnitSize);
        const staffLines = [];
        for (const anchorLine of anchor.staffLines) {
            const required = keys(anchorLine.staffFragments);
            const matching = connected.filter((line) => isSubset(required, keys(line.staffFragments)));
            if (matching.length === 1)
                staffLines.push(...matching);
            else
                staffLines.push(anchorLine);
        }
        if (existing) {
            staffs = staffs.filter((s) => s !== existing);
            staffs.push(existing.merge(new StaffDraft(staffId, staffLines, [anchor])));
        }
        else
            staffs.push(new StaffDraft(staffId, staffLines, [anchor]));
        staffId++;
    }
    return staffs.map((s) => new RawStaff(s.staffId, s.lines, s.anchors));
}
/** The same staff, found twice but not connected, kept once. */
export function removeDuplicateStaffs(staffs) {
    let result = [];
    for (const staff of staffs) {
        const overlapping = result.filter((other) => staff.isOverlapping(other));
        if (overlapping.length === 0) {
            result.push(staff);
            continue;
        }
        if (overlapping.length >= 2)
            continue;
        // The staff with the most anchors is the most reliable.
        if (overlapping[0].anchors.length < staff.anchors.length) {
            result = result.filter((s) => !s.equals(overlapping[0]));
            result.push(staff);
        }
    }
    return result;
}
/** True if most columns between the staffs have ink: the gutter between two pages of a book is empty. */
function gapHasInk(left, right, ink) {
    const [x0, x1] = [Math.max(pyInt(left.maxX), 0), pyInt(right.minX)];
    const y0 = Math.max(pyInt(Math.min(left.minY, right.minY)), 0);
    const y1 = pyInt(Math.max(left.maxY, right.maxY));
    if (x1 <= x0)
        return true;
    const [cx0, cx1] = [Math.min(x0, ink.width), Math.min(x1, ink.width)];
    const [cy0, cy1] = [Math.min(y0, ink.height), Math.min(Math.max(y1, 0), ink.height)];
    let withInk = 0;
    for (let x = cx0; x < cx1; x++)
        for (let y = cy0; y < cy1; y++)
            if (ink.data[y * ink.width + x] > 0) {
                withInk++;
                break;
            }
    const columns = cx1 - cx0;
    // NumPy's mean of no columns is NaN, and NaN >= 0.5 is false.
    return columns === 0 ? false : withInk / columns >= 0.5;
}
/** True if right continues left in the same row: a short gap, and the lines line up, one may be off. */
function continues(left, right) {
    const unitSize = mean([...left.anchors, ...right.anchors].map((a) => a.averageUnitSize));
    const gap = right.minX - left.maxX;
    if (unitSize <= 0 || gap < 0 || gap > 15 * unitSize)
        return false;
    let lineUp = 0;
    for (const [i, leftLine] of left.lines.entries()) {
        const rightLine = right.lines[i];
        const leftY = leftLine.staffFragments[leftLine.staffFragments.length - 1].getCenterExtrapolated(leftLine.maxX);
        const rightY = rightLine.staffFragments[0].getCenterExtrapolated(rightLine.minX);
        if (Math.abs(leftY - rightY) <= unitSize / 2)
            lineUp++;
    }
    return lineUp >= constants.numberOfLinesOnAStaff - 1;
}
/** Joins the two parts of a staff that symbols interrupted over a long distance, if the gap between them has ink. */
export function mergeStaffsInSameRow(staffs, ink = null) {
    const result = [...staffs].sort((a, b) => a.minX - b.minX);
    let i = 0;
    while (i < result.length) {
        const right = result
            .slice(i + 1)
            .find((other) => continues(result[i], other) && (ink === null || gapHasInk(result[i], other, ink)));
        if (right === undefined) {
            i++;
            continue;
        }
        const merged = result[i].merge(right);
        // Python's list.remove: the first one equal by value.
        result.splice(result.findIndex((s) => s.equals(right)), 1);
        result[i] = merged;
    }
    return result;
}
/** Joins fragments which continue each other, filling gaps by extrapolating, into line segments. */
export function connectStaffLines(staffLines, unitSize) {
    // Popped from the end, so from left to right.
    const remaining = [...staffLines].sort((a, b) => b.bottomLeft[0] - a.bottomLeft[0]);
    const result = [];
    let active = [];
    let lastCleanupAt = 0;
    while (remaining.length > 0) {
        const current = remaining.pop();
        const x = current.bottomLeft[0];
        if (x - lastCleanupAt > constants.maxLineGapSize(unitSize)) {
            // Line ends too far left can't connect any more.
            active = active.filter((item) => x - item[item.length - 1].bottomRight[0] < constants.maxLineGapSize(unitSize));
            lastCleanupAt = x;
        }
        if (current.box[1][0] < constants.isShortLine(unitSize))
            continue;
        let connected = false;
        for (const line of active)
            if (line[line.length - 1].isOverlappingExtrapolated(current, unitSize)) {
                line.push(current);
                connected = true;
            }
        if (!connected) {
            const line = [current];
            result.push(line);
            active.push(line);
        }
    }
    return [...result].sort((a, b) => a[0].box[0][1] - b[0].box[0][1]).map((lines, i) => new StaffLineSegment(i, lines));
}
const extrapolatedLineY = (line, x) => (line.getAt(x) ?? line.staffFragments[0]).getCenterExtrapolated(x);
/** Two lines cross if their vertical order flips somewhere across their shared width. */
export function areLinesCrossing(lines) {
    for (let i = 0; i < lines.length; i++)
        for (let j = i + 1; j < lines.length; j++) {
            const start = Math.max(lines[i].minX, lines[j].minX);
            const stop = Math.min(lines[i].maxX, lines[j].maxX);
            if (start >= stop)
                continue;
            const deltaStart = extrapolatedLineY(lines[i], start) - extrapolatedLineY(lines[j], start);
            const deltaStop = extrapolatedLineY(lines[i], stop) - extrapolatedLineY(lines[j], stop);
            if (deltaStart === 0 || deltaStop === 0 || deltaStart > 0 !== deltaStop > 0)
                return true;
        }
    return false;
}
export function areLinesParallel(lines, unitSize) {
    const fragments = lines.flatMap((l) => l.staffFragments);
    if (fragments.length === 0)
        return false;
    const average = mean(fragments.map((f) => f.angle));
    return !fragments.some((f) => Math.abs(f.angle - average) > constants.maxAngleForLinesToBeParallel &&
        f.size[0] > constants.isShortConnectedLine(unitSize));
}
function beginsOrEndsOnOneStaffLine(line, staffLines, unitSize) {
    for (const staffLine of staffLines) {
        const fragment = staffLine.getAt(line.center[0]);
        if (fragment === null)
            continue;
        if (Math.abs(fragment.getCenterExtrapolated(line.center[0]) - line.center[1]) < unitSize)
            return true;
    }
    return false;
}
/** Five parallel lines going over or interrupted by symbols that are always on a staff. */
export function findStaffAnchors(staffLines, anchorSymbols, areClefs = false) {
    const result = [];
    for (const center of anchorSymbols) {
        // The symbol interrupts the lines, so they are looked for beside it too.
        const adjacent = areClefs
            ? [center.moveToXHorizontalBy(-10), center, ...[10, 30, 60, 80].map((d) => center.moveToXHorizontalBy(d))]
            : [
                center.moveToXHorizontalBy(-10),
                center.moveToXHorizontalBy(-5),
                center,
                center.moveToXHorizontalBy(5),
                center.moveToXHorizontalBy(10),
            ];
        for (const symbol of adjacent) {
            const unit = pyRound(symbol.size[1] / (constants.numberOfLinesOnAStaff - 1));
            const thickened = symbol.makeBoxTaller(unit);
            const overlapping = touchCandidates(staffLines, thickened, 0)
                .map((i) => staffLines[i])
                .filter((l) => l.isIntersecting(thickened));
            let connected = connectStaffLines(overlapping, unit);
            if (connected.length > constants.numberOfLinesOnAStaff)
                connected = connected.filter((l) => l.maxX - l.minX > constants.isShortConnectedLine(unit));
            if (connected.length !== constants.numberOfLinesOnAStaff)
                continue;
            if (!areLinesParallel(connected, unit))
                continue;
            if (areLinesCrossing(connected))
                continue;
            if (!areClefs && !beginsOrEndsOnOneStaffLine(symbol, connected, unit))
                continue;
            result.push(new StaffAnchor(connected, symbol));
        }
    }
    return result;
}
function* resampleStaffSegment(anchor, staff, xs) {
    const x0 = anchor.symbol.center[0];
    const fragments = anchor.staffLines.map((l) => l.staffFragments[0]);
    // A starting point at the anchor.
    let previous = new StaffPoint(x0, fragments.map((f) => f.getCenterExtrapolated(x0)), mean(fragments.map((f) => f.angle)));
    for (const x of xs) {
        const lines = staff.lines.map((l) => l.getAt(x));
        const centers = lines.map((l) => (l !== null ? l.getCenterExtrapolated(x) : null));
        const values = centers.filter((c) => c !== null);
        if (centers.every((c) => c === null))
            continue;
        // As homr: positions of the deltas among the known values, used as positions among all lines.
        values.slice(1).forEach((v, i) => {
            if (v - values[i] < 0.5 * anchor.averageUnitSize) {
                centers[i] = null;
                centers[i + 1] = null;
            }
        });
        for (const [i, previousY] of previous.y.entries()) {
            const c = centers[i];
            if (c !== null && c !== undefined && Math.abs(c - previousY) > 0.5 * anchor.averageUnitSize)
                centers[i] = null;
        }
        let last = -1;
        const order = [...centers.keys(), ...[...centers.keys()].reverse()];
        for (const i of order) {
            if (centers[i] !== null)
                last = i;
            else if (last >= 0) {
                const value = centers[last];
                if (value !== null)
                    centers[i] = value + anchor.averageUnitSize * (i - last);
            }
        }
        if (centers.some((c) => c === null))
            continue;
        const angle = mean(lines.filter((l) => l !== null).map((l) => l.angle));
        previous = new StaffPoint(x, centers, angle);
        yield previous;
    }
}
/** A staff with the y of every line at every 10 pixels. */
export function resampleStaff(staff) {
    const anchors = [...staff.anchors].sort((a, b) => a.symbol.center[0] - b.symbol.center[0]);
    const density = 10;
    const toDensity = (x) => pyInt(pyRound(x / density)) * density;
    const start = floorDiv(staff.minX, density) * density;
    const stop = (floorDiv(staff.maxX, density) + 1) * density;
    const grid = [];
    let x = start;
    for (const [i, anchor] of anchors.entries()) {
        const cx = anchor.symbol.center[0];
        const toLeft = range(toDensity(x), toDensity(cx), density);
        const toRight = i < anchors.length - 1
            ? { start: pyInt(cx), stop: pyInt((cx + anchors[i + 1].symbol.center[0]) / 2) }
            : { start: toDensity(cx), stop: toDensity(stop) };
        x = toRight.stop;
        grid.push(...[...resampleStaffSegment(anchor, staff, toLeft.reverse())].reverse());
        grid.push(...resampleStaffSegment(anchor, staff, range(toRight.start, toRight.stop, density)));
    }
    return new Staff(grid);
}
/** Removes staffs outside the page. */
export function filterEdgeOfVision(staffs, height, width) {
    const usualWidth = mean(staffs.map((s) => s.maxX - s.minX));
    return staffs.filter((staff) => {
        if (staff.maxY >= height || staff.minY < 0)
            return false;
        const shorterThanUsual = staff.maxX - staff.minX < usualWidth / 2;
        const beyond = staff.minX < 0.01 * width || staff.maxX > 0.99 * width;
        return !(beyond && shorterThanUsual);
    });
}
/** The horizontal range of the long staffs: the median, as single staffs can join staffs of a neighbouring page. */
function mainColumn(extents) {
    const longest = Math.max(...extents.map(([l, r]) => r - l));
    const long = extents.filter(([l, r]) => r - l >= 0.75 * longest);
    return [median(long.map(([l]) => l)), median(long.map(([, r]) => r))];
}
const shareInColumn = (left, right, column) => right > left ? (Math.min(right, column[1]) - Math.max(left, column[0])) / (right - left) : 0;
/** The staffs of the left page, if a photo shows two pages side by side. */
function leftPage(staffs) {
    const unit = median(staffs.map((s) => s.averageUnitSize));
    for (const split of [...new Set(staffs.map((s) => s.maxX))].sort((a, b) => a - b)) {
        const left = staffs.filter((s) => s.maxX <= split);
        const right = staffs.filter((s) => s.maxX > split);
        if (left.length < 2 || right.length < 2)
            continue;
        if (Math.min(...right.map((s) => s.minX)) - split < 2 * unit)
            continue;
        const leftWidth = median(left.map((s) => s.maxX - s.minX));
        const rightWidth = median(right.map((s) => s.maxX - s.minX));
        if (leftWidth >= rightWidth / 2)
            return left;
    }
    return staffs;
}
/** Removes staffs of a neighbouring page, as in a photo of a book. */
export function filterNeighborPage(staffs) {
    if (staffs.length === 0)
        return staffs;
    const page = leftPage(staffs);
    const column = mainColumn(page.map((s) => [s.minX, s.maxX]));
    const minWidth = (column[1] - column[0]) / 2;
    return page.filter((s) => s.maxX - s.minX >= minWidth || shareInColumn(s.minX, s.maxX, column) >= 0.5);
}
export function filterUnusualAnchors(anchors) {
    if (anchors.length === 0)
        return anchors;
    const sizes = anchors.map((a) => a.averageUnitSize);
    const average = mean(sizes);
    const deviation = std(sizes);
    return anchors.filter((a) => !(Math.abs(a.averageUnitSize - average) > 3 * deviation));
}
function initZone(clefAnchors, width) {
    const makeRange = (start, stop) => [
        Math.max(pyInt(start), 0),
        Math.min(pyInt(stop), width),
    ];
    // Only right of the clef is where staff lines are expected.
    const ranges = clefAnchors
        .map((c) => makeRange(c.symbol.bottomLeft[0], c.symbol.topRight[0] + 10))
        .sort((a, b) => a[0] - b[0]);
    const result = [];
    for (const [i, r] of ranges.entries()) {
        if (i > 0 && r[0] < result[result.length - 1][1])
            result[result.length - 1] = [result[result.length - 1][0], r[1]];
        else
            result.push(r);
    }
    return result;
}
/** homr's filter_line_peaks, of which homr uses only the groups. */
function filterLinePeaks(peaks, maxGapRatio = 1.5) {
    const gaps = peaks.slice(1).map((p, i) => p - peaks[i]);
    const count = Math.max(5, pyRound(peaks.length * 0.2));
    const approxUnit = mean([...gaps].sort((a, b) => a - b).slice(0, count));
    const maxGap = approxUnit * maxGapRatio;
    const extended = [peaks[0] - maxGap - 1, ...peaks];
    const groups = [];
    let group = -1;
    for (let i = 1; i < extended.length; i++) {
        if (extended[i] - extended[i - 1] > maxGap)
            group++;
        groups.push(group);
    }
    return groups;
}
/** Rows where staff lines are, as groups of five, in a vertical slice of the staff mask. */
export function findHorizontalLines(image, x0, x1, unitSize, lineThreshold = 0) {
    const count = [0];
    for (let y = 0; y < image.height; y++) {
        let n = 0;
        for (let x = x0; x < x1; x++)
            if (image.data[y * image.width + x] > 0)
                n++;
        count.push(n & 0xffff);
    }
    count.push(0);
    const deviation = std(count);
    if (deviation === 0)
        return [];
    const average = mean(count);
    const norm = count.map((c) => (c - average) / deviation);
    // The distance merges sub-peaks within one line, with margin for jitter between two real lines.
    const centers = findPeaks(norm, { height: lineThreshold, distance: 0.7 * unitSize, prominence: 1 }).map((c) => c - 1);
    if (centers.length < constants.numberOfLinesOnAStaff)
        return [];
    const groups = filterLinePeaks(centers);
    const grouped = new Map();
    centers.forEach((center, i) => {
        if (!grouped.has(groups[i]))
            grouped.set(groups[i], []);
        grouped.get(groups[i]).push(center);
    });
    return [...grouped.values()]
        .filter((g) => g.length === constants.numberOfLinesOnAStaff)
        .map((g) => [...g].sort((a, b) => a - b));
}
function findFiveLineGroups(image, zones, unitSize) {
    const result = [];
    for (const [start, stop] of zones)
        for (const group of findHorizontalLines(image, start, Math.max(start, stop), unitSize)) {
            const [minY, maxY] = [Math.min(...group), Math.max(...group)];
            const centerY = (minY + maxY) / 2;
            const centerX = start + (stop - start) / 2;
            result.push(new RotatedBoundingBox([[pyInt(centerX), pyInt(centerY)], [stop - start, pyInt(maxY - minY)], 0], contourOf(new Int32Array(0)), 0));
        }
    return result;
}
function predictOtherAnchorsFromClefs(clefAnchors, image) {
    if (clefAnchors.length === 0)
        return [];
    const unit = mean(clefAnchors.map((a) => a.averageUnitSize));
    const symbols = clefAnchors.map((a) => a.symbol);
    return findFiveLineGroups(image, initZone(clefAnchors, image.width), unit).filter((r) => !r.isOverlappingWithAny(symbols));
}
/** Positions across the page, as parts of its width, to look for staffs without a clef. */
const SLICES_ACROSS_PAGE = [0.2, 0.35, 0.5, 0.65, 0.8];
/** Staffs whose clef and bar lines were missed, found by their lines alone, in the column of the others. */
function findStaffsWithoutClef(rawStaffs, clefAnchors, fragments, image) {
    if (rawStaffs.length === 0 || clefAnchors.length === 0)
        return [];
    const unit = mean(clefAnchors.map((a) => a.averageUnitSize));
    const width = image.width;
    const sliceWidth = Math.max(10, pyInt(2 * unit));
    const zones = SLICES_ACROSS_PAGE.map((f) => [
        pyInt(f * width),
        Math.min(width, pyInt(f * width) + sliceWidth),
    ]);
    const boxes = findFiveLineGroups(image, zones, unit).filter((b) => !b.isOverlappingWithAny(rawStaffs));
    const anchors = filterUnusualAnchors(findStaffAnchors(fragments, boxes, true));
    const candidates = removeDuplicateStaffs(findRawStaffsByConnectingLineFragments(anchors, fragments));
    const column = mainColumn(rawStaffs.map((s) => [s.minX, s.maxX]));
    const minWidth = (column[1] - column[0]) / 2;
    return candidates.filter((c) => c.maxX - c.minX >= minWidth &&
        shareInColumn(c.minX, c.maxX, column) >= 0.9 &&
        !rawStaffs.some((s) => c.isOverlapping(s)));
}
/** The unit size from the staff lines around clefs, for pages without noteheads. */
export function estimateUnitSizeFromClefs(fragments, clefsKeys) {
    const anchors = findStaffAnchors(fragments, clefsKeys, true);
    return anchors.length === 0 ? null : median(anchors.map((a) => a.averageUnitSize));
}
/** The staffs of a page; staffs can be bent, have gaps and be interrupted by symbols. */
export function detectStaff(image, fragments, clefsKeys, likelyBarOrRestLines, symbols = null) {
    const clefAnchors = findStaffAnchors(fragments, clefsKeys, true);
    let anchors = [...clefAnchors];
    anchors.push(...findStaffAnchors(fragments, predictOtherAnchorsFromClefs(clefAnchors, image), true));
    anchors.push(...findStaffAnchors(fragments, likelyBarOrRestLines, false));
    anchors = filterUnusualAnchors(anchors);
    let rawStaffs = removeDuplicateStaffs(findRawStaffsByConnectingLineFragments(anchors, fragments));
    const ink = symbols === null ? image : { ...image, data: image.data.map((v, i) => (v > 0 || symbols.data[i] > 0 ? 1 : 0)) };
    rawStaffs = mergeStaffsInSameRow(rawStaffs, ink);
    rawStaffs.push(...findStaffsWithoutClef(rawStaffs, clefAnchors, fragments, image));
    let staffs = rawStaffs.map(resampleStaff);
    staffs = filterEdgeOfVision(staffs, image.height, image.width);
    staffs = filterNeighborPage(staffs);
    return [...staffs].sort((a, b) => a.minY - b.minY);
}
