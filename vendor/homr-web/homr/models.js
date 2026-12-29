/** The six models homr reads a page with, as onnxruntime-web sessions made from bytes the caller gives. */
import { NumberReader } from './numberRecognition.js';
import { createSession } from './onnx.js';
import { StaffRelationModel } from './staffRelations.js';
import { Staff2Score } from './transformer/staff2score.js';
export const MODEL_NAMES = [
    'segmentation',
    'encoder',
    'decoder',
    'staffRelations',
    'staffPieces',
    'numbers',
];
/** Creates the sessions one after the other, so that only one model's bytes are being compiled at a time. */
export async function createModels(bytesOf, providers = ['wasm']) {
    const sessions = {};
    try {
        for (const name of MODEL_NAMES)
            sessions[name] = await createSession(await bytesOf(name), providers);
    }
    catch (error) {
        await Promise.all(Object.values(sessions).map((s) => s.release()));
        throw error;
    }
    return modelsFromSessions(sessions);
}
/**
 * Models whose sessions are made at their first run and can be let go in between, so that the big ones are never in
 * memory together.
 */
export function lazyModels(create) {
    const made = {};
    const unload = async (...names) => {
        for (const name of names) {
            const session = made[name];
            delete made[name];
            await (await session)?.release();
        }
    };
    const lazy = (name) => {
        let outputNames = [];
        let inputNames = [];
        return {
            get inputNames() {
                return inputNames;
            },
            get outputNames() {
                return outputNames;
            },
            async run(feeds) {
                made[name] ??= create(name);
                const session = await made[name];
                ({ inputNames, outputNames } = session);
                return session.run(feeds);
            },
            release: () => unload(name),
        };
    };
    const sessions = Object.fromEntries(MODEL_NAMES.map((name) => [name, lazy(name)]));
    return { ...modelsFromSessions(sessions), unload };
}
/** The models from sessions already made, one for each name. */
export function modelsFromSessions(sessions) {
    return {
        segmentation: sessions.segmentation,
        staffRelations: new StaffRelationModel(sessions.staffRelations),
        staffPieces: new StaffRelationModel(sessions.staffPieces),
        staff2score: new Staff2Score(sessions.encoder, sessions.decoder),
        numbers: new NumberReader(sessions.numbers),
        release: async () => {
            await Promise.all(Object.values(sessions).map((s) => s.release()));
        },
    };
}
