import { Fraction, sumFractions } from '../fraction.js';
import { registerClass } from '../model.js';
import vocabulary from './vocabulary.json' with { type: 'json' };
export const nonote = '.';
/** For decorations of a note, if there is none. */
export const empty = '_';
export const VOCABULARY = vocabulary;
export const INVERSE = Object.fromEntries(Object.entries(vocabulary).map(([branch, tokens]) => [
    branch,
    new Map(Object.entries(tokens).map(([token, index]) => [index, token])),
]));
export const isLowerPosition = (position) => position.startsWith('lower');
export const isUpperOrHasNoPosition = (position) => !isLowerPosition(position);
export const hasRhythmSymbolAPosition = (rhythm) => ['note', 'rest', 'clef', 'dynamic', 'octaveShift'].some((p) => rhythm.startsWith(p));
export const DYNAMICS_MODIFIER = [
    'piu',
    'dolce',
    'poco',
    'espress',
    'subito',
    'atempo',
    'leggiero',
    'pocopiu',
    'sempre',
];
/** Clefs with a small 8 above or below. Pitches are written pitches; the MusicXML writer makes them sounding. */
export const OCTAVE_CLEFS = ['clef_G2_8vb', 'clef_G2_8va', 'clef_F4_8vb', 'clef_F4_8va'];
/** An octave shift lasts until octaveShiftStop or the end of the staff. */
export const OCTAVE_SHIFTS = ['octaveShift_8va', 'octaveShift_8vb'];
export const OCTAVE_SHIFT_STOP = 'octaveShiftStop';
/** Articulations joined by _, keeping dynamic modifiers such as dynamic_dolce together. */
export function splitArticulations(articulation) {
    const parts = articulation.split('_').filter(Boolean);
    const result = [];
    for (let i = 0; i < parts.length; i++) {
        if (parts[i] === 'dynamic' && i + 1 < parts.length && DYNAMICS_MODIFIER.includes(parts[i + 1])) {
            result.push(`dynamic_${parts[i + 1]}`);
            i++;
        }
        else
            result.push(parts[i]);
    }
    return result;
}
/** A musical symbol split into the decoder's branches. */
export class EncodedSymbol {
    rhythm;
    pitch;
    lift;
    articulation;
    slur;
    position;
    /** From the transformer's attention: imprecise, ordered as the image patches are scanned. */
    coordinates;
    /** The coordinates mapped back to the image given to homr. */
    imageCoordinates = null;
    _duration = null;
    constructor(rhythm, pitch = nonote, lift = nonote, articulation = nonote, slur = nonote, position = nonote, coordinates = null) {
        this.rhythm = rhythm;
        this.pitch = pitch;
        this.lift = lift;
        this.articulation = articulation;
        this.slur = slur;
        this.position = position;
        this.coordinates = coordinates;
    }
    /** Python's copy.copy: a new symbol with the same fields. */
    copy() {
        return Object.assign(Object.create(EncodedSymbol.prototype), this);
    }
    isTuplet() {
        return this.removeTuplet().rhythm !== this.rhythm;
    }
    removeTuplet() {
        const match = /^(note|rest)_(\d+)(.*)$/s.exec(this.rhythm);
        // The number of a multirest, such as rest_5m, counts measures.
        if (!match || match[3] === 'm')
            return this;
        let duration = Number(match[2]);
        if (duration % 3 === 0)
            duration = Math.floor(duration / 3) * 2;
        else if (duration % 5 === 0)
            duration = Math.floor(duration / 5) * 4;
        else if (duration % 7 === 0)
            duration = Math.floor(duration / 7) * 4;
        else
            return this;
        const result = this.copy();
        result.rhythm = `${match[1]}_${duration}${match[3]}`;
        result._duration = null;
        return result;
    }
    changeLift(lift) {
        const result = this.copy();
        result.lift = lift;
        return result;
    }
    toUpperPosition() {
        if (isUpperOrHasNoPosition(this.position))
            return this;
        const result = this.copy();
        result.position = this.position.replace('lower', 'upper');
        return result;
    }
    isValid() {
        const hasPosition = hasRhythmSymbolAPosition(this.rhythm);
        return [this.lift, this.articulation, this.pitch, this.slur, this.position].every((s) => (s !== nonote) === hasPosition);
    }
    addArticulations(articulations) {
        const result = this.copy();
        result.articulation = [...articulations, ...splitArticulations(this.articulation)].sort().join('_');
        return result;
    }
    addSlurs(slurs) {
        const result = this.copy();
        result.slur = [...slurs, ...this.slur.split('_').filter(Boolean)].sort().join('_');
        return result;
    }
    stripArticulations(toBeRemoved, removeAll = false) {
        if (this.articulation === nonote && !hasRhythmSymbolAPosition(this.rhythm))
            return [[], this.copy()];
        const stripped = [];
        const remaining = [];
        for (const a of splitArticulations(this.articulation))
            (removeAll || toBeRemoved.includes(a) ? stripped : remaining).push(a);
        const result = this.copy();
        result.articulation = remaining.length ? remaining.join('_') : empty;
        return [stripped, result];
    }
    stripSlurs(toBeRemoved, removeAll = false) {
        if (this.slur === nonote && !hasRhythmSymbolAPosition(this.rhythm))
            return [[], this.copy()];
        const stripped = [];
        const remaining = [];
        for (const s of this.slur.split('_').filter(Boolean))
            (removeAll || toBeRemoved.includes(s) ? stripped : remaining).push(s);
        const result = this.copy();
        result.slur = remaining.length ? remaining.join('_') : empty;
        return [stripped, result];
    }
    /** The length of a note or rest, from its **kern duration. */
    getDuration() {
        // A symbol rebuilt from a recording has homr's cached duration as plain data: worked out again here.
        if (this._duration instanceof SymbolDuration)
            return this._duration;
        if (!this.rhythm.startsWith('note') && !this.rhythm.startsWith('rest'))
            return new SymbolDuration(Fraction.ZERO, 0, 1, 1, 1);
        this._duration = kernToSymbolDuration(this.rhythm.split('_')[1]);
        return this._duration;
    }
    toString() {
        return [this.rhythm, this.pitch, this.lift, this.articulation, this.slur, this.position].join(' ');
    }
    /** Python's == and hash: the same six fields. */
    get key() {
        return this.toString();
    }
    equals(other) {
        return other instanceof EncodedSymbol && other.key === this.key;
    }
}
registerClass('EncodedSymbol', EncodedSymbol);
export class SymbolDuration {
    baseDuration;
    dots;
    kern;
    actualNotes;
    normalNotes;
    fraction;
    constructor(baseDuration, dots, actualNotes, normalNotes, kern) {
        this.baseDuration = baseDuration;
        this.dots = dots;
        this.kern = kern;
        const ratio = new Fraction(actualNotes, normalNotes);
        this.actualNotes = ratio.numerator;
        this.normalNotes = ratio.denominator;
        let duration = baseDuration;
        let add = duration.div(new Fraction(2));
        for (let i = 0; i < dots; i++) {
            duration = duration.add(add);
            add = add.div(new Fraction(2));
        }
        if (this.actualNotes !== this.normalNotes)
            duration = duration.mul(new Fraction(this.normalNotes, this.actualNotes));
        this.fraction = duration;
    }
}
/** The power of two at or below n; 1 below 1, which gives wrong rhythms but something. */
export const priorPowerOfTwo = (n) => (n < 1 ? 1 : 2 ** Math.floor(Math.log2(n)));
/** A Humdrum **kern duration as a SymbolDuration. */
export function kernToSymbolDuration(kern) {
    if (kern.endsWith('m'))
        return new SymbolDuration(new Fraction(1), 0, 1, 1, 4);
    const digits = /^\d*/.exec(kern)[0];
    const base = digits ? Number(digits) : 4;
    const dots = [...kern.slice(digits.length)].filter((c) => c === '.').length;
    if (kern.includes('G'))
        return new SymbolDuration(Fraction.ZERO, dots, 1, 1, base);
    if (base === 0)
        return new SymbolDuration(new Fraction(1), dots, 1, 1, base);
    if ((base & (base - 1)) === 0)
        return new SymbolDuration(new Fraction(1, base), dots, 1, 1, base);
    const normal = priorPowerOfTwo(base);
    return new SymbolDuration(new Fraction(1, normal), dots, base, normal, normal);
}
/** Python's sorted() of symbols, whose __lt__ is str(self) > str(other): by text, descending, stable. */
export const sortSymbols = (symbols) => [...symbols].sort((a, b) => {
    const [x, y] = [a.toString(), b.toString()];
    return x > y ? -1 : x < y ? 1 : 0;
});
const startsWithAny = (text, prefixes) => prefixes.some((p) => text.startsWith(p));
function removeRedundantClefsKeysAndTimeSignatures(chords) {
    let clefUpper = '';
    let clefLower = '';
    let key = '';
    let time = '';
    return chords.map((chord) => {
        const result = [];
        for (const symbol of chord) {
            if (symbol.rhythm.startsWith('clef')) {
                if (isUpperOrHasNoPosition(symbol.position)) {
                    if (symbol.rhythm !== clefUpper) {
                        clefUpper = symbol.rhythm;
                        result.push(symbol);
                    }
                }
                else if (symbol.rhythm !== clefLower) {
                    clefLower = symbol.rhythm;
                    result.push(symbol);
                }
            }
            else if (symbol.rhythm.startsWith('keySignature')) {
                if (symbol.rhythm !== key) {
                    key = symbol.rhythm;
                    result.push(symbol);
                }
            }
            else if (symbol.rhythm.startsWith('timeSignature')) {
                if (symbol.rhythm !== time) {
                    time = symbol.rhythm;
                    result.push(symbol);
                }
            }
            else
                result.push(symbol);
        }
        return result;
    });
}
function removeDuplicatedPitches(chord) {
    if (chord.length <= 1 || !startsWithAny(chord[0].rhythm, ['note', 'rest']))
        return chord;
    const byPitch = new Map();
    const order = [];
    for (const symbol of chord) {
        const key = `${symbol.pitch} ${symbol.position}`;
        if (byPitch.has(key)) {
            // As homr: the longer one is stored under the pitch alone, so it is never used.
            if (symbol.getDuration().fraction.compare(byPitch.get(key).getDuration().fraction) > 0)
                byPitch.set(symbol.pitch, symbol);
        }
        else {
            byPitch.set(key, symbol);
            order.push(key);
        }
    }
    return order.map((key) => byPitch.get(key));
}
function groupIntoChords(symbols) {
    const chords = [];
    let inChord = false;
    for (const symbol of symbols) {
        if (symbol.rhythm === 'chord')
            inChord = true;
        else if (inChord && chords.length > 0) {
            chords[chords.length - 1].push(symbol);
            inChord = false;
        }
        else
            chords.push([symbol]);
    }
    return chords;
}
function flattenChords(chords) {
    const result = [];
    for (const chord of chords) {
        let inChord = false;
        for (const symbol of chord) {
            if (inChord)
                result.push(new EncodedSymbol('chord'));
            result.push(symbol);
            inChord = true;
        }
    }
    return result;
}
function groupIntoMeasures(chords) {
    const measures = [];
    let current = [];
    for (const chord of chords) {
        current.push(chord);
        if (chord.length > 0 && (chord[0].rhythm.includes('barline') || chord[0].rhythm.includes('repeat'))) {
            measures.push(current);
            current = [];
        }
    }
    if (current.length > 0)
        measures.push(current);
    return measures;
}
function durationOfMeasure(measure) {
    return sumFractions(measure.map((chord) => {
        let duration = Fraction.ZERO;
        for (const symbol of chord)
            if (startsWithAny(symbol.rhythm, ['note', 'rest'])) {
                const fraction = symbol.getDuration().fraction;
                if (fraction.compare(Fraction.ZERO) > 0 && (fraction.compare(duration) < 0 || duration.equals(Fraction.ZERO)))
                    duration = fraction;
            }
        return duration;
    }));
}
function typicalDurationOfMeasures(measures) {
    const durations = measures.map(durationOfMeasure);
    if (durations.length === 0)
        return Fraction.ZERO;
    return [...durations].sort((a, b) => a.compare(b))[Math.floor(durations.length / 2)];
}
/** The transformer adds too many tuplets: they are removed in measures shorter than the typical one. */
function fixOverEagerTuplets(chords) {
    const measures = groupIntoMeasures(chords);
    const typical = typicalDurationOfMeasures(measures);
    return measures.flatMap((measure) => durationOfMeasure(measure).compare(typical) < 0
        ? measure.map((chord) => chord.map((s) => s.removeTuplet()))
        : measure);
}
/** Decided per staff line, as a voice can join single staffs and grand staffs. */
function onlyKeepLowerStaffIfThereIsAClef(chords) {
    let hasLowerClef = false;
    let lineStart = 0;
    return chords.map((chord, i) => {
        if (chord.some((s) => s.rhythm === 'newline')) {
            hasLowerClef = false;
            lineStart = i + 1;
        }
        return chord.map((symbol) => {
            if (hasLowerClef)
                return symbol;
            if (i - lineStart < 5 && symbol.rhythm.startsWith('clef') && isLowerPosition(symbol.position)) {
                hasLowerClef = true;
                return symbol;
            }
            return symbol.toUpperPosition();
        });
    });
}
export function removeDuplicatedSymbols(symbols, cleanupTuplets = true) {
    let chords = groupIntoChords(symbols);
    if (cleanupTuplets)
        chords = onlyKeepLowerStaffIfThereIsAClef(fixOverEagerTuplets(chords));
    return flattenChords(removeRedundantClefsKeysAndTimeSignatures(chords.map(removeDuplicatedPitches)));
}
export function sortTokenChords(symbols, keepChordSymbol = false) {
    const chords = [];
    let inChord = false;
    for (const symbol of symbols) {
        if (symbol.rhythm === 'chord')
            inChord = true;
        else if (inChord && chords.length > 0) {
            if (keepChordSymbol)
                chords[chords.length - 1].push(new EncodedSymbol('chord'));
            chords[chords.length - 1].push(symbol);
            inChord = false;
        }
        else
            chords.push([symbol]);
    }
    return chords.map(sortSymbols);
}
export const BEAMS = ['beamStart', 'beamContinue', 'beamStop'];
/** Octaves between written and sounding pitch, such as -1 for clef_G2_8vb. */
export const octavesOfClef = (clef) => (clef.endsWith('_8vb') ? -1 : clef.endsWith('_8va') ? 1 : 0);
/** Octaves between written and sounding pitch, such as 1 for octaveShift_8va. */
export const octavesOfShift = (shift) => shift === 'octaveShift_8va' ? 1 : shift === 'octaveShift_8vb' ? -1 : 0;
/** Moves a pitch like C4 by whole octaves. */
export function transposeOctaves(pitch, octaves) {
    if (octaves === 0 || pitch.length !== 2 || !/\d/.test(pitch[1]))
        return pitch;
    return pitch[0] + String(Number(pitch[1]) + octaves);
}
/** Splits the value of the slur branch, such as into ["slurStart", "beamStop"]. */
export function splitSlurAndBeam(value) {
    if (value === nonote || value === empty)
        return [value, empty];
    const parts = value.split('_');
    const beams = parts.filter((p) => BEAMS.includes(p));
    const slurs = parts.filter((p) => !BEAMS.includes(p));
    return [slurs.join('_') || empty, beams[0] ?? empty];
}
