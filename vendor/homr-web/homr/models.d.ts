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
    /** Frees the sessions. */
    release(): Promise<void>;
}
/** Creates the sessions one after the other, so that only one model's bytes are being compiled at a time. */
export declare function createModels(bytesOf: (name: ModelName) => Uint8Array | Promise<Uint8Array>, providers?: Provider[]): Promise<Models>;
/** The models from sessions already made, one for each name. */
export declare function modelsFromSessions(sessions: Record<ModelName, Session>): Models;
