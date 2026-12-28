/**
 * The models homr-web reads with: where each is on Hugging Face, at one commit, with its size and SHA-256. The same as
 * models.json (src/manifest.test.ts checks it); the page downloads them, the library never does.
 */
import type { ModelName } from './homr/models.ts';
export interface Model {
    name: ModelName;
    url: string;
    bytes: number;
    sha256: string;
}
export declare const MODELS: readonly Model[];
