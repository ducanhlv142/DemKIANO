import { store } from './storage';

/** Bài người dùng chọn "Lưu trên máy này". Khóa là mã nội dung, nên hai tệp trùng tên mà khác nội dung không đè nhau. */
export interface SavedSong { key: string; title: string; xml: string; source: 'tep' | 'anh'; review?: string[]; savedAt: number }
const DB = 'demkiano', STORE = 'bai', VERSION = 1;
let db: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  return (db ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'key' }); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); };
    r.onerror = () => no(r.error ?? new Error('không mở được')); r.onblocked = () => no(new Error('tab khác đang giữ dữ liệu'));
  }).catch((e: unknown) => { db = null; throw e; }));
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await openDb();
  return new Promise((ok, no) => { const t = d.transaction(STORE, mode), q = f(t.objectStore(STORE)); t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error ?? q.error); t.onabort = () => no(t.error ?? new Error('bị hủy')); });
}
export const library = {
  async list(): Promise<SavedSong[]> { return ((await run('readonly', (s) => s.getAll())) as SavedSong[]).sort((a, b) => b.savedAt - a.savedAt); },
  get: (key: string) => run('readonly', (s) => s.get(key)) as Promise<SavedSong | undefined>,
  /** Chỉ hoàn tất khi trình duyệt xác nhận đã ghi. */
  async put(s: SavedSong, replace?: string) {
    // Ghi bản sửa và xóa bản trước trong cùng giao dịch. Hết dung lượng sẽ hoàn tác cả hai.
    try {
      await run('readwrite', (t) => {
        const request = t.put(s);
        if (replace && replace !== s.key) t.delete(replace);
        return request;
      });
      if (replace && replace !== s.key) { store.drop(`bai:${replace}`); store.drop(`vt:${replace}`); }
    }
    catch (e) { throw new Error(e instanceof DOMException && e.name === 'QuotaExceededError' ? 'Máy không còn đủ chỗ lưu.' : 'Trình duyệt không cho lưu bài.', { cause: e }); }
    // Xin trình duyệt đừng tự dọn; bị từ chối thì vẫn lưu được.
    try { await navigator.storage?.persist?.(); } catch { /* không bắt buộc */ }
  },
  async remove(key: string) { await run('readwrite', (s) => s.delete(key)); store.drop(`bai:${key}`); store.drop(`vt:${key}`); },
  clear: () => run('readwrite', (s) => s.clear()),
};
