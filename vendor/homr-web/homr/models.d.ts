/** The six models homr reads a page with, as onnxruntime-web sessions made from bytes the caller gives. */
import { NumberReader } from './numberRecognition.ts';
import { type Provider, type Session } from './onnx.ts';
import { StaffRelationModel } from './staffRelations.ts';
import { Staff2Score } from './transformer/staff2score.ts';
export type ModelName = 'segmentation' | 'encoder' | 'decoder' | 'staffRelations' | 'staffPieces' | 'numbers';
export declare const MODEL_NAMES: readonly ModelName[];
export interface Models {
    segmentation: Session;
    staffRelations: StaffRelationModel;
    staffPieces: StaffRelationModel;
    staff2score: Staff2Score;
    numbers: NumberReader;
    /** Lets go of models a page is done with, where they can be made again for the next page. */
    unload?(...names: ModelName[]): Promise<void>;
    /** Frees the sessions. */
    release(): Promise<void>;
}
/** Creates the sessions one after the other, so that only one model's bytes are being compiled at a time. */
export declare function createModels(bytesOf: (name: ModelName) => Uint8Array | Promise<Uint8Array>, providers?: Provider[]): Promise<Models>;
/**
 * Models whose sessions are made at their first run and can be let go in between, so that the big ones are never in
 * memory together.
 */
export declare function lazyModels(create: (name: ModelName) => Promise<Session>): Models;
/** The models from sessions already made, one for each name. */
export declare function modelsFromSessions(sessions: Record<ModelName, Session>): Models;
