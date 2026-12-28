import { type EncodedSymbol } from '../transformer/vocabulary.ts';
import * as m from './model.ts';
import { type TimeSignature } from './tokens.ts';
export declare const getStaff: (symbol: EncodedSymbol) => 1 | 2;
/** Voice numbers belong to the part: staff 1 has voices 1-4, staff 2 voices 5-8. */
export declare const getXmlVoice: (staff: number, layer: number) => number;
/** Lays out the token groups of one part into measures. */
export declare class PartBuilder {
    private part;
    private groups;
    private division;
    private nominators;
    private leadingLength;
    private nominator;
    private inheritedTime;
    private beats;
    private timeSignatureNo;
    private voltaNumber;
    private lastVoltaMeasure;
    private clefOctaves;
    private shiftOctaves;
    private time;
    private restMeasures;
    private measure;
    constructor(voice: EncodedSymbol[], part: m.Part, metronome: m.Metronome | null, inheritedTime: TimeSignature | null);
    build(): m.Measure[];
    private closeMeasure;
    /** The measure a bar line ends: the current one, or the last if this has no notes. */
    private closeOrReuseMeasure;
    private onNotes;
    private onMultiRest;
    private onMeasureRest;
    private onNewline;
    private onClef;
    private onTime;
    /** A sign that ends a measure goes to its right bar line and closes it; with no notes yet, to the measure before. */
    private onBarline;
    private onVolta;
    private onMarking;
    private divisions;
    /** A rest that fills the measure, such as in a staff hidden in a system. */
    private measureRest;
    /** A whole rest alone in its staff fills the measure in any meter, such as 9/8. */
    private markWholeMeasureRests;
    private addMeasureRests;
    private dynamic;
    private octaveShift;
    /** A shift stops after the last note of its measure. */
    private stopOctaveShifts;
    /** The notes of one position: a chord per duration, rests after the notes. */
    private noteChord;
    private note;
    private addArticulations;
}
