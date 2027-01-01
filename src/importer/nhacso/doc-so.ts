/** Tiến trình nền đọc nhạc số, để màn hình không đứng trong lúc đọc. */
import type { Gray } from './anh';
import { readJianpu } from './read';

const me = self as unknown as { onmessage: (e: MessageEvent<Gray>) => void; postMessage(x: unknown): void };
me.onmessage = (e) => { try { me.postMessage({ page: readJianpu(e.data) }); } catch (x) { me.postMessage({ error: x instanceof Error ? x.message : String(x) }); } };
