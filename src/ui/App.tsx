import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_NAME, SPEED } from '../config';
import { octaveFor, pickVoice, voiceOf, VOICES, type VoiceId } from '../audio/bank';
import type { Levels } from '../audio/mixer';
import type { ReviewInput } from './scan/Review';
import { scanNotice } from './scan/notice';
import { extractXml, ImportError } from '../importer/loadFile';
import { parseScore } from '../importer/parseScore';
import type { Score } from '../model/types';
import { num } from '../model/fraction';
import { setBusy, startOffline } from '../pwa/offline';
import { beatInfo, tempoAt } from '../playback/performance';
import { Session, type PracticeConfig } from '../playback/session';
import { guessProfile, profileOf } from './profiles';
import { SAMPLES } from './samples';
import { ScoreView } from './ScoreView';
import type { Layout } from './scoreLayout';
import { Settings } from './Settings';
import { Help, Home, UpdateBar } from './Home';
import { library, type SavedSong } from './library';
import { store, type GlobalPrefs, type SongPrefs } from './storage';
import { usePlayer } from './usePlayer';
import { VoiceLab } from './VoiceLab';
import { Curtain, Stage } from './stage/Stage';
import { StageGrid } from './stage/StagePicker';
import { stageOf, type StageId } from './stage/stages';

// Bản một tệp HTML không có dịch vụ local đi kèm nên không mang theo phần đọc ảnh.
const CAN_SCAN = import.meta.env.MODE !== 'single';
const Review = import.meta.env.MODE !== 'single' ? lazy(() => import('./scan/Review').then((m) => ({ default: m.Review }))) : null;
const ScanFlow = import.meta.env.MODE !== 'single' ? lazy(() => import('./scan/ScanFlow').then((m) => ({ default: m.ScanFlow }))) : null;
const few = (a: string[]) => `ô ${a.slice(0, 6).join(', ')}${a.length > 6 ? ` và ${a.length - 6} ô khác` : ''}`;
const isScan = (f: File) => /^image\/|pdf$/.test(f.type) || /\.(pdf|png|jpe?g|webp|hei[cf])$/i.test(f.name);

const LEVELS: Levels = { click: { vol: 0.75, mute: false }, count: { vol: 0.85, mute: false }, sing: { vol: 0.8, mute: false }, model: { vol: 0.55, mute: false }, accomp: { vol: 0.5, mute: false } };
const GLOBAL: GlobalPrefs = { offsetMs: 0, keys: { toggle: 'Space', toA: 'KeyA', slower: 'Minus', faster: 'Equal' }, voicePick: 'auto', singOctave: 'vua', awake: true, last: null, scrollLock: false, stage: 'nhung', motion: 'day' };

function defaults(score: Score, part: number, from: number, to: number): SongPrefs {
  const p = score.parts[part]!, id = guessProfile(p, score), pr = profileOf(id);
  return {
    profile: id, scale: 1, soloView: score.parts.length > 1, zoom: 1,
    levels: { ...LEVELS, sing: { ...LEVELS.sing, mute: !pr.sing } },
    cfg: { from, to, mode: 'steady', loop: true, countBars: 1, recount: true, demoOnce: false, part, staff: 0, voice: '', singStaff: p.staves > 1 ? 1 : 0, chordPick: 'high', nameBy: 'written', countMode: pr.countMode, subdivide: false, modelInPlay: false, singInPlay: false, timbre: pr.timbre },
  };
}
function valid(p: SongPrefs | null, s: Score): p is SongPrefs {
  const c = p?.cfg, part = c && s.parts[c.part];
  return !!c && !!part && c.from >= 0 && c.from <= c.to && c.to < s.measures.length && c.staff <= part.staves && !!p.levels?.accomp && p.scale >= SPEED.min && p.scale <= SPEED.max;
}
/** Bài mẫu, bài đã lưu trên máy, hoặc bài mới mở chưa lưu */
type Source = { kind: 'mau'; id: string } | { kind: 'luu' } | { kind: 'tam'; from: 'tep' | 'anh' };
interface Song { score: Score; prefs: SongPrefs; src: Source }
const TRY = 'sao-vao-lai';
function openSample(id: string): Song { const s = SAMPLES.find((x) => x.id === id) ?? SAMPLES[0]!; return open(s.xml, { kind: 'mau', id: s.id }, s.from, s.to); }
const atPractice = () => location.hash === '#tap';
function open(xml: string, src: Source, from?: number, to?: number): Song {
  const score = parseScore(xml), saved = store.get<SongPrefs>(`bai:${score.key}`);
  return { score, src, prefs: valid(saved, score) ? saved : defaults(score, 0, (from ?? 1) - 1, (to ?? score.measures.length) - 1) };
}

export function App() {
  const [global, setGlobal] = useState<GlobalPrefs>(() => ({ ...GLOBAL, ...store.get<GlobalPrefs>('chung') }));
  const [song, setSong] = useState<Song>(() => openSample(global.last?.kind === 'mau' ? global.last.id : TRY));
  const [home, setHome] = useState(() => !atPractice()), [saved, setSaved] = useState<SavedSong[]>([]), [asking, setAsking] = useState(''), [note, setNote] = useState(''), [hideSave, setHideSave] = useState(false);
  /** Tải lại trang giữa lúc tập bài đã lưu: bài nằm trong kho nên phải chờ đọc ra, chưa được ghi đè "bài gần nhất". */
  const [booting, setBooting] = useState(() => atPractice() && global.last?.kind === 'luu');
  /** Việc cần làm ngay khi bài mới đã vào bộ phát: tự phát, hoặc đứng ở ô đã dừng lần trước. */
  const next = useRef<'phat' | 'mo-lai' | null>('mo-lai');
  const [error, setError] = useState<{ text: string; hint?: string } | null>(null);
  const [panel, setPanel] = useState<'none' | 'songs' | 'settings' | 'lab' | 'scan' | 'review' | 'help' | 'stage'>('none');
  const [picking, setPicking] = useState<null | { first: number | null }>(null);
  const [drag, setDrag] = useState(false);
  /** Ảnh và bản máy đọc của lần quét gần nhất, giữ tới khi quét bài khác hoặc đóng trang */
  const [scan, setScan] = useState<{ input: ReviewInput; key: string } | null>(null), [hideScan, setHideScan] = useState(false);
  const [scanFiles, setScanFiles] = useState<File[]>([]);
  const { score, prefs, src } = song;
  const { cfg, scale, levels } = prefs;
  const overlay = useRef<HTMLDivElement>(null), hud = useRef<HTMLDivElement>(null), fileInput = useRef<HTMLInputElement>(null);

  const session = useMemo(() => new Session(score, cfg), [score, cfg]);
  const midis = useMemo(() => session.sing.map((n) => n.midi!), [session]);
  const voice = VOICES.some((v) => v.id === global.voicePick) ? (global.voicePick as VoiceId) : pickVoice(midis);
  const shift = global.singOctave === 'goc' ? 0 : octaveFor(voice, midis);
  const outside = midis.filter((m) => m + shift < voiceOf(voice).low || m + shift > voiceOf(voice).high).length;
  const onHalt = useCallback((s: Session, measure: number | null) => { if (measure === null) store.drop(`vt:${s.score.key}`); else store.set(`vt:${s.score.key}`, measure); }, []);
  const player = usePlayer({ session, scale, levels, voice, shift, offsetMs: global.offsetMs, awake: global.awake, onHalt, overlay: () => overlay.current, hud: () => hud.current });
  const { painter, leave, toggle, toA, seek, state, unlock, restore } = player;

  const patch = useCallback((f: (p: SongPrefs) => SongPrefs) => setSong((s) => ({ ...s, prefs: f(s.prefs) })), []);
  const setCfg = useCallback((c: Partial<PracticeConfig>) => patch((p) => ({ ...p, cfg: { ...p.cfg, ...c } })), [patch]);
  const setScale = useCallback((f: (x: number) => number) => patch((p) => ({ ...p, scale: Math.min(SPEED.max, Math.max(SPEED.min, f(p.scale))) })), [patch]);
  useEffect(() => { store.set(`bai:${score.key}`, prefs); }, [score, prefs]);
  useEffect(() => { store.set('chung', global); painter.scrollLock = global.scrollLock; painter.lively = global.motion !== 'nhe'; }, [global, painter]);
  const stage = stageOf(global.stage), setStage = (id: StageId) => setGlobal((g) => ({ ...g, stage: id }));
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', stage.bar); }, [stage]);

  const goPractice = useCallback(() => { setHome(false); if (!atPractice()) history.pushState({ tap: 1 }, '', '#tap'); }, []);
  const load = useCallback((make: () => Song, then: 'phat' | 'mo-lai' = 'mo-lai') => {
    try { const s = make(); leave(); next.current = then; setSong(s); setError(null); setPicking(null); setPanel('none'); setNote(''); setHideSave(false); goPractice(); return true; }
    catch (e) { setPanel('none'); goPractice(); setError(e instanceof ImportError ? { text: e.message, hint: e.hint } : { text: `Không đọc được tệp: ${e instanceof Error ? e.message : String(e)}` }); return false; }
  }, [leave, goPractice]);
  // Chạy sau hiệu ứng của bộ phát, khi bộ phát đã nhận bài mới
  useEffect(() => {
    const todo = next.current; if (home || !todo) return; next.current = null;
    if (todo === 'phat') { toggle(); return; }
    const at = store.get<number>(`vt:${score.key}`); if (at !== null) restore(at);
  }, [session, home, score, toggle, restore]);
  const reload = useCallback(async () => { try { setSaved(await library.list()); } catch { setSaved([]); } }, []);
  const save = async (s: Song, quiet = false) => {
    const from = s.src.kind === 'tam' ? s.src.from : 'tep';
    try { await library.put({ key: s.score.key, title: s.score.title, xml: s.score.xml, source: from, savedAt: Date.now() }); setSong((c) => (c.score.key === s.score.key ? { ...c, src: { kind: 'luu' } } : c)); if (!quiet) setNote('Đã lưu bài trên máy này.'); await reload(); }
    catch (e) { setError({ text: `Chưa lưu được bài. ${e instanceof Error ? e.message : ''}`, hint: 'Bạn vẫn tập được ngay bây giờ. Lần sau hãy mở lại từ tệp gốc.' }); }
  };
  /** Bản đọc từ ảnh vào thẳng màn hình tập. `edited`: vừa sửa ở màn hình xem lại, thay cho bản đang lưu. */
  const openScan = (input: ReviewInput, edited = false) => {
    const old = scan; let made: Song | null = null;
    const ok = load(() => { const s = open(input.xml, { kind: 'tam', from: 'anh' }); return (made = edited && s.score.measures.length === score.measures.length && valid(prefs, s.score) ? { ...s, prefs } : s); });
    const now = made as Song | null;
    if (old && old.input.pages !== input.pages) old.input.pages.forEach((p) => URL.revokeObjectURL(p.url));
    setScan({ input, key: now?.score.key ?? '' }); setHideScan(edited);
    if (!ok || !now) { setPanel('review'); return; } // bản đọc hỏng tới mức chưa phát được: mở chỗ sửa luôn
    void save(now, !edited).then(async () => { if (edited && old?.key && old.key !== now.score.key) { await library.remove(old.key); await reload(); } });
  };
  const resume = useCallback(async () => {
    const l = store.get<GlobalPrefs>('chung')?.last; if (!l) { goPractice(); return; }
    if (l.kind === 'mau') { load(() => openSample(l.id)); return; }
    let s: SavedSong | undefined; try { s = await library.get(l.id); } catch { /* bị chặn lưu trữ */ }
    if (s) load(() => open(s.xml, { kind: 'luu' }));
    else { goPractice(); setError({ text: `Không còn thấy bài "${l.title}" trên máy này.`, hint: 'Trình duyệt có thể đã dọn dữ liệu. Hãy mở lại từ tệp gốc.' }); setGlobal((g) => ({ ...g, last: null })); }
  }, [goPractice, load]);
  const tryNow = () => {
    unlock();
    load(() => { const s = openSample(TRY), d = defaults(s.score, 0, s.prefs.cfg.from, s.prefs.cfg.to), x = SAMPLES.find((q) => q.id === TRY)!; return { ...s, prefs: { ...d, levels: s.prefs.levels, zoom: s.prefs.zoom, cfg: { ...d.cfg, from: x.from! - 1, to: x.to! - 1, mode: 'echo' } } }; }, 'phat');
  };
  useEffect(() => {
    void startOffline();
    void (async () => {
      // Bản trước giữ bài từ ảnh trong localStorage; chuyển sang kho bài mới rồi mới xóa chỗ cũ
      const old = store.get<{ title: string; xml: string }[]>('anh');
      if (old) try { for (const o of old) { const c = parseScore(o.xml); await library.put({ key: c.key, title: o.title, xml: o.xml, source: 'anh', savedAt: Date.now() }); } store.drop('anh'); } catch { /* lần sau thử lại */ }
      await reload(); if (booting) { await resume(); setBooting(false); }
    })();
    // chỉ chạy một lần khi mở app
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const back = () => { if (atPractice()) setHome(false); else { leave(); next.current = 'mo-lai'; setPanel('none'); setHome(true); } }; window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, [leave]);
  const goHome = () => {
    if ((history.state as { tap?: number } | null)?.tap) { history.back(); return; }
    // Mở thẳng vào trang tập thì phía sau không có màn hình đầu để quay lại
    history.replaceState(null, '', location.pathname + location.search); leave(); next.current = 'mo-lai'; setPanel('none'); setHome(true);
  };
  const importFile = useCallback(async (f: File) => { if (CAN_SCAN && isScan(f)) { leave(); setError(null); setScanFiles([f]); setPanel('scan'); return; } const b = new Uint8Array(await f.arrayBuffer()); load(() => open(extractXml(b, f.name), { kind: 'tam', from: 'tep' })); }, [load, leave]);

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
      if (home || e.repeat || e.ctrlKey || e.metaKey || e.altKey || t.closest('input,select,textarea,[data-keycap],.scan')) return;
      const act = Object.entries(global.keys).find(([, code]) => code === e.code)?.[0];
      if (!act) return;
      e.preventDefault();
      if (t instanceof HTMLButtonElement) t.blur();
      if (act === 'toggle') toggle(); else if (act === 'toA') toA(); else setScale((x) => x + (act === 'faster' ? 0.05 : -0.05));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [home, global.keys, toggle, toA, setScale]);

  const base = tempoAt(score, cfg.from), bi = beatInfo(score.measures[cfg.from]!.time), perBeat = num(bi.len);
  const bpm = (base * scale) / perBeat, unit = bi.compound ? '♩.' : { 4: '𝅝', 2: '𝅗𝅥', 1: '♩', 0.5: '♪' }[perBeat] ?? '♩';
  const no = (i: number) => score.measures[i]!.number;
  const severe = score.warnings.filter((w) => w.severe);
  const notes = [
    ...severe.map((w) => (w.measure === null ? w.text : `Ô ${no(w.measure)}: ${w.text}`)), ...session.perf.notices,
    ...(outside && !levels.sing.mute ? [`${outside} nốt nằm ngoài tầm giọng ${voiceOf(voice).name} đã đo; các nốt đó phát bằng tiếng đàn dẫn, không có lời.`] : []),
    ...(player.voiceError ? [player.voiceError] : []),
    ...(score.tempoMissing ? [`Bản nhạc không ghi tốc độ ở đầu bài; đang dùng ${Math.round(score.tempos[0]!.qpm)} nốt đen/phút, bạn sửa được ở ô tốc độ.`] : []),
  ];
  const scanned = scan && scan.key === score.key ? scanNotice(scan.input, score) : null;
  const playing = state === 'playing' || state === 'loading';
  useEffect(() => { setBusy(playing); }, [playing]);
  const range = `Ô ${no(cfg.from)}–${no(cfg.to)}`, tempo = `${unit} = ${Math.round(bpm)}`, lastId = src.kind === 'mau' ? src.id : src.kind === 'luu' ? score.key : '';
  useEffect(() => { if (!home && !booting && lastId) setGlobal((g) => ({ ...g, last: { kind: src.kind === 'mau' ? 'mau' : 'luu', id: lastId, title: score.title, range, bpm: tempo } })); }, [home, booting, lastId, src.kind, score.title, range, tempo]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 6000); return () => clearTimeout(t); }, [note]);

  return (
    <div className="app" data-stage={stage.id} data-motion={global.motion} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void importFile(f); }}>
      <Stage key={stage.id} id={stage.id} live />
      <div className="hud" ref={hud} data-testid="hud" data-kind="idle" inert={home}>
        <div className="turn"><strong data-h="turn" /><span data-h="next" /></div>
        <div className="note"><strong data-h="main" data-testid="main" /><span data-h="sub" data-testid="sub" /><i className="hold"><i data-h="hold" /></i></div>
        <div className="meta"><span data-h="then" /><span data-h="chord" /><span><b data-h="bar" /> · tốc độ <b data-h="bpm" /></span></div>
      </div>

      <main inert={home}>
        <ScoreView score={score} from={cfg.from} to={cfg.to} pickFirst={picking?.first ?? null} soloPart={prefs.soloView && score.parts.length > 1 ? cfg.part : null} zoom={prefs.zoom}
          overlay={overlay} onLayout={onLayout} onMeasure={onMeasure} onError={onViewError} />
        {picking && <div className="toast" role="status">{picking.first === null ? 'Chạm vào ô đầu của đoạn cần tập' : `Ô đầu là ${no(picking.first)}. Chạm vào ô cuối`}<button type="button" onClick={() => setPicking(null)}>Thôi</button></div>}
        {!home && !playing && !error && !picking && <div className="stack">
          <UpdateBar onSave={leave} />
          {state === 'interrupted' ? <div className="toast" role="status"><span>Đang dừng giữa bài.</span><button type="button" onClick={toggle}>Tiếp tục có đếm vào</button></div>
            : scanned && !hideScan ? <div className="toast" role="status" data-testid="scan-note"><span>Đã đọc xong {score.measures.length} ô, bấm Phát để tập luôn.{scanned.missing.map((x) => ` ${x}.`)}{scanned.time && ` Không thấy số chỉ nhịp, app đoán là ${scanned.time}.`}{scanned.guessed.length > 0 && ` App tự sửa trường độ ở ${few(scanned.guessed.map(no))}.`}{scanned.doubts.length > 0 && ` Có thể còn sai ở ${few(scanned.doubts.map(no))}.`}</span><span className="pair"><button type="button" onClick={() => { leave(); setPanel('review'); }}>Xem và sửa</button><button type="button" onClick={() => setHideScan(true)}>Đóng</button></span></div>
            : src.kind === 'tam' && !hideSave ? <div className="toast" role="status"><span>Bài này chưa lưu, đóng trang là phải mở lại từ tệp.</span><span className="pair"><button type="button" onClick={() => void save(song)}>Lưu trên máy này</button><button type="button" onClick={() => setHideSave(true)}>Để sau</button></span></div>
            : note ? <div className="toast" role="status">{note}</div>
            : notes.length > 0 && <details className="notes" data-testid="notes"><summary>{notes.length} điều cần biết trước khi phát</summary><ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul></details>}
        </div>}
        {error && <div className="toast bad" role="alert"><div><b>{error.text}</b>{error.hint && <p>{error.hint}</p>}</div><button type="button" onClick={() => setError(null)}>Đóng</button></div>}
        {drag && <div className="drop">Thả tệp .musicxml, .xml, .mxl{CAN_SCAN ? ', ảnh hoặc PDF' : ''} vào đây</div>}
      </main>

      <div className="lamps" data-h="lamps" inert={home} />
      <footer inert={home}>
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
        {CAN_SCAN ? <><button type="button" className="wide" onClick={() => { leave(); setScanFiles([]); setPanel('scan'); }}>Mở ảnh hoặc PDF bản in</button><p className="hint">Bản in được đọc ngay trên máy của bạn, không gửi đi đâu. Đọc xong là tập được ngay.</p>{scanned && <button type="button" className="wide ghost" onClick={() => { leave(); setPanel('review'); }}>Xem và sửa bản máy đọc</button>}</>
          : <p className="hint">Muốn đọc ảnh hoặc PDF, hãy chạy app từ thư mục đầy đủ (DemKIANO.bat) trên máy tính có cài Audiveris.</p>}
        {src.kind === 'tam' && <button type="button" className="wide" onClick={() => { setPanel('none'); void save(song); }}>Lưu “{score.title}” trên máy này</button>}
        {saved.length > 0 && <><h3>Bài đã lưu trên máy</h3><ul className="songs mine">{saved.map((s) => <li key={s.key}><button type="button" aria-current={s.key === score.key} onClick={() => load(() => open(s.xml, { kind: 'luu' }))}><b>{s.title}</b><span>{s.source === 'anh' ? 'Đọc từ ảnh' : 'Từ tệp'}, lưu ngày {new Date(s.savedAt).toLocaleDateString('vi')}</span></button>
          <button type="button" aria-label={`Xóa ${s.title}`} onClick={() => { if (asking !== s.key) { setAsking(s.key); return; } setAsking(''); void library.remove(s.key).then(reload); if (s.key === score.key) setSong((c) => ({ ...c, src: { kind: 'tam', from: s.source } })); if (global.last?.id === s.key) setGlobal((g) => ({ ...g, last: null })); }}>{asking === s.key ? 'Xóa thật?' : 'Xóa'}</button></li>)}</ul></>}
        <h3>Bài mẫu tự viết</h3>
        <ul className="songs">{SAMPLES.map((s) => <li key={s.id}><button type="button" aria-current={src.kind === 'mau' && s.id === src.id} onClick={() => load(() => openSample(s.id))}><b>{s.name}</b><span>{s.about}</span></button></li>)}</ul>
        <button type="button" className="wide ghost" onClick={() => { leave(); setPanel('lab'); }}>Chọn và nghe thử giọng xướng âm</button>
        <button type="button" className="wide ghost" onClick={() => setPanel('help')}>Trợ giúp và thêm vào màn hình chính</button>
        <button type="button" className="wide ghost" onClick={goHome}>Về màn hình đầu</button>
      </aside>}
      {panel === 'settings' && <Settings score={score} prefs={prefs} patch={patch} setCfg={setCfg} global={global} setGlobal={setGlobal} autoVoice={pickVoice(midis)} sings={{ voice, shift, outside, total: midis.length, error: player.voiceError }} playing={playing} onStage={() => setPanel('stage')} onLab={() => { leave(); setPanel('lab'); }} onClose={() => setPanel('none')}
        onProfile={(id) => { const p = profileOf(id); patch((x) => ({ ...x, profile: id, levels: { ...x.levels, sing: { ...x.levels.sing, mute: !p.sing } }, cfg: { ...x.cfg, timbre: p.timbre, countMode: p.countMode } })); }}
        onPart={(i) => patch((x) => { const d = defaults(score, i, x.cfg.from, x.cfg.to); return { ...x, profile: d.profile, levels: { ...x.levels, sing: { ...x.levels.sing, mute: d.levels.sing.mute } }, cfg: { ...x.cfg, part: i, staff: 0, voice: '', singStaff: d.cfg.singStaff, timbre: d.cfg.timbre, countMode: d.cfg.countMode } }; })}
        onClear={() => { leave(); store.clear(); setSaved([]); setGlobal(GLOBAL); setSong({ score, src: src.kind === 'luu' ? { kind: 'tam', from: 'tep' } : src, prefs: defaults(score, 0, 0, score.measures.length - 1) }); library.clear().catch(() => setError({ text: 'Trình duyệt chưa cho xóa các bài đã lưu.', hint: 'Hãy đóng các tab khác của app rồi thử lại.' })); }} />}
      {panel === 'scan' && ScanFlow && <Suspense fallback={<div className="scan"><p className="center">Đang mở…</p></div>}><ScanFlow files={scanFiles} onClose={() => setPanel('none')} onUse={openScan} /></Suspense>}
      {panel === 'review' && scan && Review && <Suspense fallback={<div className="scan"><p className="center">Đang mở…</p></div>}><div className="scan"><Review input={scan.input} voicePick={global.voicePick} onBack={() => setPanel('none')} onUse={(xml, map, guess) => openScan({ ...scan.input, xml, map, guess }, true)} /></div></Suspense>}
      {panel === 'help' && <Help onClose={() => setPanel('none')} />}
      <Curtain key={`man-${stage.id}`} id={stage.id} open={!home} />
      {home && <Home last={global.last} onTry={tryNow} onResume={() => { unlock(); void resume(); }} onOpen={() => { goPractice(); setPanel('songs'); }} onHelp={() => setPanel('help')} stage={stage.id} onStage={setStage} />}
      {panel === 'stage' && <aside className="panel" aria-label="Sân khấu"><header><h2>Sân khấu</h2><button type="button" onClick={() => setPanel('settings')}>Xong</button></header><p className="hint">Chạm để đổi ngay, kể cả khi đang phát. Khuông nhạc luôn giữ nền sáng để dễ đọc.</p><StageGrid value={stage.id} onPick={setStage} /></aside>}
      {panel === 'lab' && <VoiceLab pick={global.voicePick} auto={pickVoice(midis)} onPick={(voicePick) => setGlobal((g) => ({ ...g, voicePick }))} onClose={() => setPanel('none')} />}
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
