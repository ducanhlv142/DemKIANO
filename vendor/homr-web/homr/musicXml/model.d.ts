export declare class Pitch {
    step: string;
    octave: string;
    alter: number | null;
    constructor(step: string, octave: string, alter?: number | null);
    key: () => string;
}
export declare class Slur {
    type: string;
    number: number | null;
    constructor(type: string, number?: number | null);
}
export declare class Note {
    staff: number;
    voice: number;
    pitch: Pitch | null;
    isChord: boolean;
    isGrace: boolean;
    isMeasureRest: boolean;
    duration: number | null;
    type: string | null;
    dots: number;
    accidental: string | null;
    timeModification: [number, number] | null;
    /** The model's position, such as upper2; null for rests that fill a measure. */
    position: string | null;
    /** The primary beam as the model predicted it. */
    beamState: string | null;
    beams: [number, string][];
    stem: string | null;
    hasTremolo: boolean;
    ties: string[];
    direct: string[];
    tuplets: string[];
    articulations: string[];
    ornaments: [string, Record<string, string>, string | null][];
    slurs: Slur[];
    imagePosition: [number, number] | null;
    /** In divisions from the start of the measure. */
    start: number;
    constructor(staff: number, voice: number, init?: Partial<Note>);
    get end(): number;
    get isRest(): boolean;
    get isSecondVoice(): boolean;
}
export declare class Clef {
    staff: number;
    sign: string;
    line: string;
    octaveChange: number;
    time: number;
    constructor(staff: number, sign: string, line: string, octaveChange: number, time?: number);
}
export declare class Key {
    fifths: number;
    staff: number | null;
    time: number;
    constructor(fifths: number, staff?: number | null, time?: number);
}
export declare class Time {
    beats: string;
    beatType: string;
    time: number;
    constructor(beats: string, beatType: string, time?: number);
}
export declare class MultipleRest {
    measures: number;
    time: number;
    constructor(measures: number, time?: number);
}
export type Attribute = Clef | Key | Time | MultipleRest;
export declare const isAttribute: (item: Item) => item is Attribute;
export declare class Dynamics {
    staff: number;
    marks: [string, string | null][];
    time: number;
    constructor(staff: number, marks: [string, string | null][], time?: number);
}
export declare class OctaveShift {
    staff: number;
    type: string;
    placement: string;
    time: number;
    constructor(staff: number, type: string, placement: string, time?: number);
}
export declare class Metronome {
    perMinute: number;
    tempo: number;
    time: number;
    constructor(perMinute: number, tempo: number, time?: number);
}
export declare class NewSystem {
    time: number;
    constructor(time?: number);
}
export declare class BarStyle {
    style: string;
    constructor(style: string);
}
export declare class Ending {
    type: string;
    number: number;
    constructor(type: string, number: number);
}
export declare class Repeat {
    direction: string;
    constructor(direction: string);
}
export declare class Barline {
    location: string;
    time: number;
    children: (BarStyle | Ending | Repeat)[];
    constructor(location: string, time?: number);
}
export type Item = Note | Attribute | Dynamics | OctaveShift | Metronome | NewSystem | Barline;
export declare class Measure {
    number: number;
    /** Added for a multi-measure rest: its voices aren't rebalanced. */
    isRestFiller: boolean;
    items: Item[];
    constructor(number: number, 
    /** Added for a multi-measure rest: its voices aren't rebalanced. */
    isRestFiller?: boolean);
    notes: () => Note[];
    hasNotes: () => boolean;
    /** The notes, a chord as one list. */
    chords(): Note[][];
    /** Where the last note ends. */
    end: () => number;
    barline(location: string): Barline;
}
export declare class Part {
    id: string;
    hasTwoStaves: boolean;
    measures: Measure[];
    /** Per quarter note. */
    divisions: number;
    constructor(id: string, hasTwoStaves: boolean);
}
