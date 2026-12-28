/** Gọi dịch vụ local (omr/server.mjs), dịch vụ này cũng chính là nơi phục vụ trang. */
export interface OmrStatus { found: boolean; version: string | null; tested: string; tooOld: boolean }
export interface OmrJob { id: string; state: 'queued' | 'running' | 'done' | 'failed'; error: string | null; progress: number; files: { i: number; name: string }[] }
const code = () => { const c = new URLSearchParams(location.search).get('ma'); try { if (c) sessionStorage.setItem('demkiano-ma', c); return c ?? sessionStorage.getItem('demkiano-ma') ?? '1'; } catch { return c ?? '1'; } };
async function call(path: string, init: RequestInit = {}) {
  const r = await fetch(`/api/omr/${path}`, { ...init, headers: { 'x-demkiano': code() } });
  if (!r.ok) { const e = (await r.json().catch(() => null)) as { error?: string } | null; throw new Error(e?.error ?? `Dịch vụ nhận dạng báo lỗi ${r.status}.`); }
  return r;
}
/** null: trang không chạy từ dịch vụ local nên không nhận dạng được. */
export async function omrStatus(): Promise<OmrStatus | null> {
  if (!location.protocol.startsWith('http')) return null;
  try { const r = await call('status'); return r.headers.get('content-type')?.includes('json') ? ((await r.json()) as OmrStatus) : null; } catch { return null; }
}
export async function startJob(pages: Blob[]): Promise<OmrJob> {
  const parts: BlobPart[] = [];
  for (const p of pages) { const n = new DataView(new ArrayBuffer(4)); n.setUint32(0, p.size); parts.push(n.buffer, p); }
  return (await (await call('jobs', { method: 'POST', body: new Blob(parts) })).json()) as OmrJob;
}
export const pollJob = async (id: string) => (await (await call(`jobs/${id}`)).json()) as OmrJob;
export const jobFile = async (id: string, i: number) => new Uint8Array(await (await call(`jobs/${id}/files/${i}`)).arrayBuffer());
export const cancelJob = (id: string) => call(`jobs/${id}`, { method: 'DELETE' }).catch(() => undefined);
