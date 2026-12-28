// Ported from homr (https://github.com/liebharc/homr), homr/music_xml/model.py, AGPL-3.0 with homr's exception.
// A typed model of MusicXML: the builder makes it from tokens, the passes complete it, the writer writes it. Notes know
// when they start; the writer adds the backups and forwards.
export class Pitch {
    step;
    octave;
    alter;
    constructor(step, octave, alter = null) {
        this.step = step;
        this.octave = octave;
        this.alter = alter;
    }
    key = () => `${this.step}|${this.alter === null ? '' : this.alter}|${this.octave}`;
}
export class Slur {
    type;
    number;
    constructor(type, number = null) {
        this.type = type;
        this.number = number;
    }
}
export class Note {
    staff;
    voice;
    pitch = null;
    isChord = false;
    isGrace = false;
    isMeasureRest = false;
    duration = null;
    type = null;
    dots = 0;
    accidental = null;
    timeModification = null;
    /** The model's position, such as upper2; null for rests that fill a measure. */
    position = null;
    /** The primary beam as the model predicted it. */
    beamState = null;
    beams = [];
    stem = null;
    hasTremolo = false;
    ties = [];
    direct = [];
    tuplets = [];
    articulations = [];
    ornaments = [];
    slurs = [];
    imagePosition = null;
    /** In divisions from the start of the measure. */
    start = 0;
    constructor(staff, voice, init = {}) {
        this.staff = staff;
        this.voice = voice;
        Object.assign(this, init);
    }
    get end() {
        return this.start + (this.duration ?? 0);
    }
    get isRest() {
        return this.pitch === null;
    }
    get isSecondVoice() {
        return (this.position ?? '').endsWith('2');
    }
}
export class Clef {
    staff;
    sign;
    line;
    octaveChange;
    time;
    constructor(staff, sign, line, octaveChange, time = 0) {
        this.staff = staff;
        this.sign = sign;
        this.line = line;
        this.octaveChange = octaveChange;
        this.time = time;
    }
}
export class Key {
    fifths;
    staff;
    time;
    constructor(fifths, staff = null, time = 0) {
        this.fifths = fifths;
        this.staff = staff;
        this.time = time;
    }
}
export class Time {
    beats;
    beatType;
    time;
    constructor(beats, beatType, time = 0) {
        this.beats = beats;
        this.beatType = beatType;
        this.time = time;
    }
}
export class MultipleRest {
    measures;
    time;
    constructor(measures, time = 0) {
        this.measures = measures;
        this.time = time;
    }
}
export const isAttribute = (item) => item instanceof Clef || item instanceof Key || item instanceof Time || item instanceof MultipleRest;
export class Dynamics {
    staff;
    marks;
    time;
    constructor(staff, marks, time = 0) {
        this.staff = staff;
        this.marks = marks;
        this.time = time;
    }
}
export class OctaveShift {
    staff;
    type;
    placement;
    time;
    constructor(staff, type, placement, time = 0) {
        this.staff = staff;
        this.type = type;
        this.placement = placement;
        this.time = time;
    }
}
export class Metronome {
    perMinute;
    tempo;
    time;
    constructor(perMinute, tempo, time = 0) {
        this.perMinute = perMinute;
        this.tempo = tempo;
        this.time = time;
    }
}
export class NewSystem {
    time;
    constructor(time = 0) {
        this.time = time;
    }
}
export class BarStyle {
    style;
    constructor(style) {
        this.style = style;
    }
}
export class Ending {
    type;
    number;
    constructor(type, number) {
        this.type = type;
        this.number = number;
    }
}
export class Repeat {
    direction;
    constructor(direction) {
        this.direction = direction;
    }
}
export class Barline {
    location;
    time;
    children = [];
    constructor(location, time = 0) {
        this.location = location;
        this.time = time;
    }
}
export class Measure {
    number;
    isRestFiller;
    items = [];
    constructor(number, 
    /** Added for a multi-measure rest: its voices aren't rebalanced. */
    isRestFiller = false) {
        this.number = number;
        this.isRestFiller = isRestFiller;
    }
    notes = () => this.items.filter((item) => item instanceof Note);
    hasNotes = () => this.items.some((item) => item instanceof Note);
    /** The notes, a chord as one list. */
    chords() {
        const result = [];
        for (const note of this.notes()) {
            if (note.isChord && result.length)
                result[result.length - 1].push(note);
            else
                result.push([note]);
        }
        return result;
    }
    /** Where the last note ends. */
    end = () => Math.max(0, ...this.notes().map((n) => n.end));
    barline(location) {
        for (const item of this.items)
            if (item instanceof Barline && item.location === location)
                return item;
        const barline = new Barline(location);
        this.items.push(barline);
        return barline;
    }
}
export class Part {
    id;
    hasTwoStaves;
    measures = [];
    /** Per quarter note. */
    divisions = 0;
    constructor(id, hasTwoStaves) {
        this.id = id;
        this.hasTwoStaves = hasTwoStaves;
    }
}
