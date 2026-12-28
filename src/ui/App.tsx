import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_NAME, SPEED } from '../config';
import { pickVoice, VERIFIED } from '../audio/bank';
import type { Levels } from '../audio/mixer';
import { extractXml, ImportError } from '../importer/loadFile';
import { parseScore } from '../importer/parseScore';
import type { Score } from '../model/types';
import { num } from '../model/fraction';
import { beatInfo, tempoAt } from '../playback/performance';
import { Session, type PracticeConfig } from '../playback/session';
import { guessProfile, profileOf } from './profiles';
import { SAMPLES } from './samples';
import { ScoreView } from './ScoreView';
import type { Layout } from './scoreLayout';
import { Settings } from './Settings';
import { kept, store, type GlobalPrefs, type SongPrefs } from './storage';
import { usePlayer } from './usePlayer';
import { VoiceLab } from './VoiceLab';

// Bản một tệp HTML không có dịch vụ local đi kèm nên không mang theo phần đọc ảnh.
const CAN_SCAN = import.meta.env.MODE !== 'single';
const ScanFlow = import.meta.env.MODE !== 'single' ? lazy(() => import('./scan/ScanFlow').then((m) => ({ default: m.ScanFlow }))) : null;
const isScan = (f: File) => /^image\/|pdf$/.test(f.type) || /\.(pdf|png|jpe?g|webp|hei[cf])$/i.test(f.name);

const LEVELS: Levels = { click: { vol: 0.75, mute: false }, count: { vol: 0.85, mute: false }, sing: { vol: 0.8, mute: false }, model: { vol: 0.55, mute: false }, accomp: { vol: 0.5, mute: false } };
const GLOBAL: GlobalPrefs = { offsetMs: 0, keys: { toggle: 'Space', toA: 'KeyA', slower: 'Minus', faster: 'Equal' }, lastSample: 'sao-vao-lai', scrollLock: false };

function defaults(score: Score, part: number, from: number, to: number): SongPrefs {
  const p = score.parts[part]!, id = guessProfile(p, score), pr = profileOf(id);
  return {
    profile: id, scale: 1, voicePick: 'auto', soloView: score.parts.length > 1, zoom: 1,
    levels: { ...LEVELS, sing: { ...LEVELS.sing, mute: !pr.sing } },
    cfg: { from, to, mode: 'steady', loop: true, countBars: 1, recount: true, demoOnce: false, part, staff: 0, voice: '', singStaff: p.staves > 1 ? 1 : 0, chordPick: 'high', nameBy: 'written', countMode: pr.countMode, subdivide: false, modelInPlay: false, singInPlay: false, timbre: pr.timbre },
  };
}
function valid(p: SongPrefs | null, s: Score): p is SongPrefs {
  const c = p?.cfg, part = c && s.parts[c.part];
  return !!c && !!part && c.from >= 0 && c.from <= c.to && c.to < s.measures.length && c.staff <= part.staves && !!p.levels?.accomp && p.scale >= SPEED.min && p.scale <= SPEED.max;
}
interface Song { score: Score; prefs: SongPrefs }
function open(xml: string, from?: number, to?: number): Song {
  const score = parseScore(xml), saved = store.get<SongPrefs>(`bai:${score.key}`);
  return { score, prefs: valid(saved, score) ? saved : defaults(score, 0, (from ?? 1) - 1, (to ?? score.measures.length) - 1) };
}

export function App() {
  const [global, setGlobal] = useState<GlobalPrefs>(() => ({ ...GLOBAL, ...store.get<GlobalPrefs>('chung') }));
  const [song, setSong] = useState<Song>(() => { const k = kept.list().find((x) => `anh:${x.title}` === global.lastSample); if (k) try { return open(k.xml); } catch { /* bản lưu hỏng thì mở bài mẫu */ } const s = SAMPLES.find((x) => x.id === global.lastSample) ?? SAMPLES[0]!; return open(s.xml, s.from, s.to); });
  const [error, setError] = useState<{ text: string; hint?: string } | null>(null);
  const [panel, setPanel] = useState<'none' | 'songs' | 'settings' | 'lab' | 'scan'>('none');
  const [picking, setPicking] = useState<null | { first: number | null }>(null);
  const [drag, setDrag] = useState(false);
  const [scanFiles, setScanFiles] = useState<File[]>([]), [mine, setMine] = useState(kept.list);
  const { score, prefs } = song;
  const { cfg, scale, levels } = prefs;
  const overlay = useRef<HTMLDivElement>(null), hud = useRef<HTMLDivElement>(null), fileInput = useRef<HTMLInputElement>(null);

  const session = useMemo(() => new Session(score, cfg), [score, cfg]);
  const midis = useMemo(() => session.sing.map((n) => n.midi!), [session]);
  const voice = prefs.voicePick === 'auto' ? pickVoice(midis) : prefs.voicePick;
  const outside = midis.filter((m) => m < VERIFIED[voice].low || m > VERIFIED[voice].high).length;
  const player = usePlayer({ session, scale, levels, voice, offsetMs: global.offsetMs, overlay: () => overlay.current, hud: () => hud.current });
  const { painter, stop, toggle, toA, seek, state } = player;

  const patch = useCallback((f: (p: SongPrefs) => SongPrefs) => setSong((s) => ({ ...s, prefs: f(s.prefs) })), []);
  const setCfg = useCallback((c: Partial<PracticeConfig>) => patch((p) => ({ ...p, cfg: { ...p.cfg, ...c } })), [patch]);
  const setScale = useCallback((f: (x: number) => number) => patch((p) => ({ ...p, scale: Math.min(SPEED.max, Math.max(SPEED.min, f(p.scale))) })), [patch]);
  useEffect(() => { store.set(`bai:${score.key}`, prefs); }, [score, prefs]);
  useEffect(() => { store.set('chung', global); painter.scrollLock = global.scrollLock; }, [global, painter]);

  const load = useCallback((make: () => Song) => {
    try { const s = make(); stop(); setSong(s); setError(null); setPicking(null); setPanel('none'); return true; }
    catch (e) { setPanel('none'); setError(e instanceof ImportError ? { text: e.message, hint: e.hint } : { text: `Không đọc được tệp: ${e instanceof Error ? e.message : String(e)}` }); return false; }
  }, [stop]);
  const keep = (xml: string) => {
    const title = parseScore(xml).title, ok = kept.add(title, xml); setMine(kept.list()); setGlobal((g) => ({ ...g, lastSample: `anh:${title}` }));
    if (!ok) setError({ text: 'Trình duyệt không còn chỗ để giữ bài này cho lần sau.', hint: 'Bạn vẫn tập được ngay bây giờ. Lần sau hãy bấm "Tải MusicXML" ở màn hình duyệt để giữ tệp.' });
  };
  const importFile = useCallback(async (f: File) => { if (CAN_SCAN && isScan(f)) { stop(); setError(null); setScanFiles([f]); setPanel('scan'); return; } const b = new Uint8Array(await f.arrayBuffer()); load(() => open(extractXml(b, f.name))); }, [load, stop]);

  const onLayout = useCallback((l: Layout | null, sc: HTMLElement) => painter.setLayout(l, sc), [painter]);
  const onViewError = useCallback((text: string) => setError({ text }), []);
  const onMeasure = useCallback((i: number) => {
    if (!picking) { if (i >= cfg.from && i <= cfg.to) seek(i); return; }
    if (picking.first === null) { setPicking({ first: i }); return; }
    setCfg({ from: Math.min(picking.first, i), to: Math.max(picking.first, i) }); setPicking(null);
  }, [picking, cfg.from, cfg.to, seek, setCfg]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || t.closest('input,select,textarea,[data-keycap],.scan')) return;
      const act = Object.entries(global.keys).find(([, code]) => code === e.code)?.[0];
      if (!act) return;
      e.preventDefault();
      if (t instanceof HTMLButtonElement) t.blur();
      if (act === 'toggle') toggle(); else if (act === 'toA') toA(); else setScale((x) => x + (act === 'faster' ? 0.05 : -0.05));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [global.keys, toggle, toA, setScale]);

  const base = tempoAt(score, cfg.from), bi = beatInfo(score.measures[cfg.from]!.time), perBeat = num(bi.len);
  const bpm = (base * scale) / perBeat, unit = bi.compound ? '♩.' : { 4: '𝅝', 2: '𝅗𝅥', 1: '♩', 0.5: '♪' }[perBeat] ?? '♩';
  const no = (i: number) => score.measures[i]!.number;
  const severe = score.warnings.filter((w) => w.severe);
  const notes = [
    ...severe.map((w) => (w.measure === null ? w.text : `Ô ${no(w.measure)}: ${w.text}`)), ...session.perf.notices,
    ...(outside && !levels.sing.mute ? [`${outside} nốt nằm ngoài tầm giọng ${voice === 'nu' ? 'nữ' : 'nam'} đã kiểm chứng; các nốt đó phát bằng âm dẫn đúng cao độ, không đổi quãng tám.`] : []),
    ...(player.voiceError ? [`Không tải được giọng hát (${player.voiceError}). Đang dùng âm dẫn cao độ, chưa phải xướng âm.`] : []),
    ...(score.tempoMissing ? [`Bản nhạc không ghi tốc độ ở đầu bài; đang dùng ${Math.round(score.tempos[0]!.qpm)} nốt đen/phút, bạn sửa được ở ô tốc độ.`] : []),
  ];
  const playing = state === 'playing' || state === 'loading';

  return (
    <div className="app" onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void importFile(f); }}>
      <div className="hud" ref={hud} data-testid="hud" data-kind="idle">
        <div className="turn"><strong data-h="turn" /><span data-h="next" /></div>
        <div className="lamps" data-h="lamps" />
        <div className="note"><strong data-h="main" data-testid="main" /><span data-h="sub" data-testid="sub" /><i className="hold"><i data-h="hold" /></i></div>
        <div className="meta"><span data-h="then" /><span data-h="chord" /><span><b data-h="bar" /> · tốc độ <b data-h="bpm" /></span></div>
      </div>

      <main>
        <ScoreView score={score} from={cfg.from} to={cfg.to} pickFirst={picking?.first ?? null} soloPart={prefs.soloView && score.parts.length > 1 ? cfg.part : null} zoom={prefs.zoom}
          overlay={overlay} onLayout={onLayout} onMeasure={onMeasure} onError={onViewError} />
        {picking && <div className="toast" role="status">{picking.first === null ? 'Chạm vào ô đầu của đoạn cần tập' : `Ô đầu là ${no(picking.first)}. Chạm vào ô cuối`}<button type="button" onClick={() => setPicking(null)}>Thôi</button></div>}
        {state === 'interrupted' && <div className="toast" role="status">Đã tạm dừng vì ứng dụng bị gián đoạn. Bấm Tiếp tục để đếm lại một ô rồi chơi từ ô đang dở.</div>}
        {error && <div className="toast bad" role="alert"><div><b>{error.text}</b>{error.hint && <p>{error.hint}</p>}</div><button type="button" onClick={() => setError(null)}>Đóng</button></div>}
        {notes.length > 0 && !error && !picking && !playing && state !== 'interrupted' && <details className="notes" data-testid="notes"><summary>{notes.length} điều cần biết trước khi phát</summary><ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul></details>}
        {drag && <div className="drop">Thả tệp .musicxml, .xml, .mxl{CAN_SCAN ? ', ảnh hoặc PDF' : ''} vào đây</div>}
      </main>

      <footer>
        <button type="button" className="play" onClick={toggle} aria-label={playing ? 'Tạm dừng' : state === 'idle' ? 'Phát' : 'Tiếp tục'}><Icon d={playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z'} /><span>{playing ? 'Dừng' : state === 'idle' ? 'Phát' : 'Tiếp tục'}</span></button>
        <button type="button" onClick={toA} aria-label="Về đầu đoạn A"><Icon d="M6 5h2.5v14H6zM19 5v14L9.5 12z" /><span>Về A</span></button>
        <div className="group" role="group" aria-label="Tốc độ">
          <button type="button" onClick={() => setScale((x) => x - 0.05)} aria-label="Chậm hơn">−</button>
          <label className="bpm"><span>{unit} =</span><NumberBox label="Số phách mỗi phút" value={Math.round(bpm)} min={Math.ceil((base * SPEED.min) / perBeat)} max={Math.floor((base * SPEED.max) / perBeat)} onCommit={(v) => setScale(() => (v * perBeat) / base)} /></label>
          <button type="button" onClick={() => setScale((x) => x + 0.05)} aria-label="Nhanh hơn">+</button>
        </div>
        <div className="seg" role="group" aria-label="Chế độ tập">
          <button type="button" aria-pressed={cfg.mode === 'steady'} onClick={() => setCfg({ mode: 'steady' })}>Dẫn nhịp</button>
          <button type="button" aria-pressed={cfg.mode === 'echo'} onClick={() => setCfg({ mode: 'echo' })}>Mẫu rồi tập</button>
        </div>
        <button type="button" aria-pressed={!!picking} onClick={() => setPicking(picking ? null : { first: null })} data-testid="range"><span className="big">Ô {no(cfg.from)}–{no(cfg.to)}</span><span>Chọn đoạn</span></button>
        <button type="button" aria-pressed={!levels.sing.mute} onClick={() => patch((p) => ({ ...p, levels: { ...p.levels, sing: { ...p.levels.sing, mute: !p.levels.sing.mute } } }))}><span className="big">Đô Rê</span><span>{levels.sing.mute ? 'Giọng tắt' : 'Giọng bật'}</span></button>
        <button type="button" aria-pressed={cfg.loop} onClick={() => setCfg({ loop: !cfg.loop })}><Icon d="M17 3l4 4-4 4V8H7v4H5V6h12zM7 21l-4-4 4-4v3h10v-4h2v6H7z" /><span>Lặp</span></button>
        <button type="button" onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')} aria-expanded={panel === 'settings'}><Icon d="M4 6h9v2H4zM17 6h3v2h-3zM13 4h2v6h-2zM4 16h3v2H4zM11 16h9v2h-9zM8 14h2v6H8z" /><span>Tùy chỉnh</span></button>
        <button type="button" onClick={() => setPanel(panel === 'songs' ? 'none' : 'songs')} aria-expanded={panel === 'songs'}><Icon d="M9 4l11-2v13.5a3 3 0 1 1-2-2.8V6.4L11 7.7v9.8a3 3 0 1 1-2-2.8z" /><span>Bài nhạc</span></button>
      </footer>

      <input ref={fileInput} type="file" hidden accept=".musicxml,.xml,.mxl" data-testid="file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f); }} />
      {panel === 'songs' && <aside className="panel" aria-label="Bài nhạc">
        <header><h2>{APP_NAME}</h2><button type="button" onClick={() => setPanel('none')}>Đóng</button></header>
        <button type="button" className="wide" onClick={() => fileInput.current?.click()}>Mở tệp MusicXML</button>
        <p className="hint">Đọc được .musicxml, .xml và .mxl. Bản nhạc chỉ nằm trên máy bạn.</p>
        {CAN_SCAN ? <><button type="button" className="wide" onClick={() => { stop(); setScanFiles([]); setPanel('scan'); }}>Mở ảnh hoặc PDF bản in</button><p className="hint">Audiveris đọc bản in ngay trên máy tính của bạn, rồi bạn duyệt từng ô trước khi tập.</p></>
          : <p className="hint">Muốn đọc ảnh hoặc PDF, hãy chạy app từ thư mục đầy đủ (KUVKO-doc-anh.cmd) trên máy tính có cài Audiveris.</p>}
        {mine.length > 0 && <><h3>Bài đã duyệt từ ảnh</h3><ul className="songs mine">{mine.map((s) => <li key={s.title}><button type="button" aria-current={s.title === score.title} onClick={() => { if (load(() => open(s.xml))) setGlobal((g) => ({ ...g, lastSample: `anh:${s.title}` })); }}><b>{s.title}</b></button><button type="button" aria-label={`Xóa ${s.title}`} onClick={() => { kept.remove(s.title); setMine(kept.list()); }}>Xóa</button></li>)}</ul></>}
        <h3>Bài mẫu tự viết</h3>
        <ul className="songs">{SAMPLES.map((s) => <li key={s.id}><button type="button" aria-current={s.name === score.title} onClick={() => { if (load(() => open(s.xml, s.from, s.to))) setGlobal((g) => ({ ...g, lastSample: s.id })); }}><b>{s.name}</b><span>{s.about}</span></button></li>)}</ul>
        <button type="button" className="wide ghost" onClick={() => { stop(); setPanel('lab'); }}>Thử giọng xướng âm</button>
      </aside>}
      {panel === 'settings' && <Settings score={score} prefs={prefs} patch={patch} setCfg={setCfg} global={global} setGlobal={setGlobal} autoVoice={pickVoice(midis)} onClose={() => setPanel('none')}
        onProfile={(id) => { const p = profileOf(id); patch((x) => ({ ...x, profile: id, levels: { ...x.levels, sing: { ...x.levels.sing, mute: !p.sing } }, cfg: { ...x.cfg, timbre: p.timbre, countMode: p.countMode } })); }}
        onPart={(i) => patch((x) => { const d = defaults(score, i, x.cfg.from, x.cfg.to); return { ...x, profile: d.profile, levels: { ...x.levels, sing: { ...x.levels.sing, mute: d.levels.sing.mute } }, cfg: { ...x.cfg, part: i, staff: 0, voice: '', singStaff: d.cfg.singStaff, timbre: d.cfg.timbre, countMode: d.cfg.countMode } }; })}
        onClear={() => { stop(); store.clear(); setMine([]); setGlobal(GLOBAL); setSong({ score, prefs: defaults(score, 0, 0, score.measures.length - 1) }); }} />}
      {panel === 'scan' && ScanFlow && <Suspense fallback={<div className="scan"><p className="center">Đang mở…</p></div>}><ScanFlow files={scanFiles} onClose={() => setPanel('none')} onUse={(xml) => { if (load(() => open(xml))) keep(xml); }} /></Suspense>}
      {panel === 'lab' && <VoiceLab onClose={() => setPanel('none')} />}
    </div>
  );
}
function Icon({ d }: { d: string }) { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} fill="currentColor" /></svg>; }

/** Ô số: gõ thoải mái, chỉ áp dụng khi rời ô hoặc nhấn Enter. */
export function NumberBox({ value, min, max, label, onCommit }: { value: number; min: number; max: number; label: string; onCommit(v: number): void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => { if (draft !== null) { const v = Number(draft); if (draft.trim() && Number.isFinite(v)) onCommit(Math.min(max, Math.max(min, v))); setDraft(null); } };
  return <input aria-label={label} inputMode="numeric" value={draft ?? String(value)} onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))} onFocus={(e) => e.target.select()} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setDraft(null); }} />;
}
