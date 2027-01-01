import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SPEED } from '../config';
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
import { guessProfile, profileOf, matchingPart, SAMPLE_BY_PROFILE } from './profiles';
import { SAMPLES } from './samples';
import { ScoreView } from './ScoreView';
import type { Layout } from './scoreLayout';
import { Settings, type Tab } from './Settings';
import { Help, Home, UpdateBar } from './Home';
import { library, type SavedSong } from './library';
import { store, type GlobalPrefs, type SongPrefs } from './storage';
import { usePlayer } from './usePlayer';
import { VoiceLab } from './VoiceLab';
import { Dock, type DockPanel } from './Dock';
import { Icon } from './icons';
import { Sheet } from './kit';
import { Library, type LibraryProps } from './LibraryPanel';
import { ModeSheet, RangeSheet, SoundSheet, TempoSheet } from './sheets/controls';
import { Curtain, Stage } from './stage/Stage';
import { StageGrid } from './stage/StagePicker';
import { stageOf, type StageId } from './stage/stages';

// Bản một tệp HTML không có dịch vụ local đi kèm nên không mang theo phần đọc ảnh.
const CAN_SCAN = import.meta.env.MODE !== 'single';
const Review = import.meta.env.MODE !== 'single' ? lazy(() => import('./scan/Review').then((m) => ({ default: m.Review }))) : null;
const ScanFlow = import.meta.env.MODE !== 'single' ? lazy(() => import('./scan/ScanFlow').then((m) => ({ default: m.ScanFlow }))) : null;
const few = (a: string[]) => `ô ${a.slice(0, 6).join(', ')}${a.length > 6 ? ` và ${a.length - 6} ô khác` : ''}`;
const isScan = (f: File) => /^image\/|pdf$/.test(f.type) || /\.(pdf|png|jpe?g|webp|hei[cf])$/i.test(f.name);

const LEVELS: Levels = { click: { vol: 0.75, mute: false }, count: { vol: 0.85, mute: false }, sing: { vol: 0.8, mute: false }, model: { vol: 0, mute: true }, accomp: { vol: 0, mute: true } };
const GLOBAL: GlobalPrefs = { offsetMs: 0, keys: { toggle: 'Space', toA: 'KeyA', slower: 'Minus', faster: 'Equal' }, voicePick: 'auto', singOctave: 'vua', names: 'doremi', awake: true, last: null, scrollLock: false, stage: 'nhung', motion: 'day' };

function defaults(score: Score, part: number, from: number, to: number): SongPrefs {
  const p = score.parts[part]!, id = guessProfile(p, score), pr = profileOf(id);
  return {
    profile: id, scale: 1, soloView: score.parts.length > 1, zoom: 1,
    levels: { ...LEVELS, sing: { ...LEVELS.sing, mute: !pr.sing } },
    cfg: { readingOnly: true, from, to, mode: 'steady', loop: true, countBars: 1, recount: true, demoOnce: false, part, staff: 0, voice: '', singStaff: p.staves > 1 ? 1 : 0, chordPick: 'high', nameBy: 'written', countMode: pr.countMode, subdivide: false, modelInPlay: false, singInPlay: false, timbre: pr.timbre },
  };
}
function valid(p: SongPrefs | null, s: Score): p is SongPrefs {
  const c = p?.cfg, part = c && s.parts[c.part];
  return !!c && !!part && c.from >= 0 && c.from <= c.to && c.to < s.measures.length && c.staff <= part.staves && !!p.levels?.accomp && p.scale >= SPEED.min && p.scale <= SPEED.max;
}
/** Bài mẫu, bài đã lưu trên máy, hoặc bài mới mở chưa lưu */
type Source = { kind: 'mau'; id: string } | { kind: 'luu' } | { kind: 'tam'; from: 'tep' | 'anh' };
interface Song { score: Score; prefs: SongPrefs; src: Source }
// Áp dụng tại một điểm chung cho ảnh, tệp, bài mẫu và thư viện.
function instrumentSong(song: Song, instrument?: string): Song {
  const { score, prefs } = song;
  const current = prefs.cfg;
  if (!instrument && !current.followInstrument) return song;
  const part = instrument ? matchingPart(score, instrument) : 0;
  const p = profileOf(instrument || guessProfile(score.parts[part]!, score));
  if (instrument && prefs.profile === instrument && current.followInstrument) return song;
  const singStaff = score.parts[part]!.staves > 1 ? 1 : 0;
  return { ...song, prefs: { ...prefs, profile: p.id,
    levels: { ...prefs.levels, sing: { ...prefs.levels.sing, mute: !p.sing } },
    cfg: { ...current, part, melodyOnly: false, staff: 0, voice: '', singStaff, backingLine: undefined,
      followInstrument: !!instrument, timbre: p.timbre, countMode: p.countMode } } };
}
const TRY = 'sao-vao-lai';
function openSample(id: string): Song { const s = SAMPLES.find((x) => x.id === id) ?? SAMPLES[0]!; return open(s.xml, { kind: 'mau', id: s.id }, s.from, s.to); }
const atPractice = () => location.hash === '#tap';
function open(xml: string, src: Source, from?: number, to?: number): Song {
  const score = parseScore(xml), saved = store.get<SongPrefs>(`bai:${score.key}`);
  const prefs = valid(saved, score) ? saved : defaults(score, 0, (from ?? 1) - 1, (to ?? score.measures.length) - 1);
  // Bản cũ tắt sẵn giọng hát cho một số nhạc cụ. Chỉ chuyển thiết lập này một lần.
  if (!prefs.cfg.readingOnly) {
    prefs.cfg = { ...prefs.cfg, readingOnly: true, melodyOnly: false, modelInPlay: false };
    prefs.levels = { ...prefs.levels, model: LEVELS.model, accomp: LEVELS.accomp, sing: LEVELS.sing };
  }
  return { score, src, prefs };
}

type Panel = 'none' | 'songs' | 'settings' | 'lab' | 'scan' | 'review' | 'help' | 'stage' | DockPanel;
const DOCK: Partial<Record<Panel, string>> = { range: 'Đoạn tập', tempo: 'Tốc độ', mode: 'Cách tập', sound: 'Âm thanh' };

export function App() {
  const [global, setGlobal] = useState<GlobalPrefs>(() => ({ ...GLOBAL, ...store.get<GlobalPrefs>('chung') }));
  const [song, setSong] = useState<Song>(() => instrumentSong(openSample(global.last?.kind === 'mau' ? global.last.id : TRY), global.instrument));
  const [home, setHome] = useState(() => !atPractice()), [saved, setSaved] = useState<SavedSong[]>([]), [note, setNote] = useState(''), [hideSave, setHideSave] = useState(false);
  /** Tải lại trang giữa lúc tập bài đã lưu: bài nằm trong kho nên phải chờ đọc ra, chưa được ghi đè "bài gần nhất". */
  const [booting, setBooting] = useState(() => atPractice() && global.last?.kind === 'luu');
  /** Việc cần làm ngay khi bài mới đã vào bộ phát: tự phát, hoặc đứng ở ô đã dừng lần trước. */
  const next = useRef<'phat' | 'mo-lai' | null>('mo-lai');
  const [error, setError] = useState<{ text: string; hint?: string } | null>(null);
  /** Bảng đang mở, bảng đang trượt đóng, và bảng sẽ quay lại khi bấm mũi tên */
  const [{ panel, leaving, back }, setPanels] = useState<{ panel: Panel; leaving: Panel | null; back: Panel }>({ panel: 'none', leaving: null, back: 'none' });
  const setPanel = useCallback((p: Panel, back: Panel = 'none') => setPanels((o) => ({ panel: p, leaving: p !== 'none' ? null : o.panel === 'none' ? o.leaving : o.panel, back: p === 'none' ? o.back : back })), []);
  useEffect(() => { if (!leaving) return; const t = setTimeout(() => setPanels((o) => ({ ...o, leaving: null })), 220); return () => clearTimeout(t); }, [leaving]);
  const [tab, setTab] = useState<Tab>('phan'), [at, setAt] = useState(0);
  const [picking, setPicking] = useState<null | { first: number | null }>(null);
  const [drag, setDrag] = useState(false);
  /** Ảnh và bản máy đọc của lần quét gần nhất, giữ tới khi quét bài khác hoặc đóng trang */
  const [scan, setScan] = useState<{ input: ReviewInput; key: string } | null>(null), [hideScan, setHideScan] = useState(false);
  const [scanFiles, setScanFiles] = useState<File[]>([]);
  const { score, prefs, src } = song;
  const { cfg, scale, levels } = prefs;
  const overlay = useRef<HTMLDivElement>(null), hud = useRef<HTMLDivElement>(null), fileInput = useRef<HTMLInputElement>(null);

  const rhythm = prefs.profile === 'trong' || score.parts[cfg.part]!.percussion;
  const session = useMemo(() => new Session(score, { ...cfg, readingOnly: true, rhythmOnly: rhythm, vocals: rhythm ? 'main' : cfg.vocals,
    nameBy: global.names === 'so' ? 'number' : cfg.nameBy,
  }), [score, cfg, global.names, rhythm]);
  const midis = useMemo(() => session.sing.map((n) => n.midi!), [session]);
  const voice = VOICES.some((v) => v.id === global.voicePick) ? (global.voicePick as VoiceId) : pickVoice(midis);
  const shift = global.singOctave === 'goc' ? 0 : octaveFor(voice, midis);

  const harmony = session.vocals;
  const second = VOICES.find((v) => v.id === global.backingVoice)?.id ?? (voiceOf(voice).male ? 'nu' : 'nam');
  const backing = useMemo(() => harmony.mode === 'main' ? undefined : {
    voice: second, shift: global.singOctave === 'goc' ? 0 : octaveFor(second, harmony.backing.map((n) => n.midi!)),
  }, [harmony, second, global.singOctave]);
  const backingOnly = harmony.mode === 'backing' && backing;
  const activeVoice = backingOnly ? second : voice;
  const activeShift = backingOnly ? backingOnly.shift : shift;
  const outOfRange = (notes: number[], id: VoiceId, k: number) => notes.filter((m) => m + k < voiceOf(id).low || m + k > voiceOf(id).high).length;
  const outside = (backingOnly ? 0 : outOfRange(midis, voice, shift)) + (backing ? outOfRange(harmony.backing.map((n) => n.midi!), second, backing.shift) : 0);
  const onHalt = useCallback((s: Session, measure: number | null) => { if (measure === null) store.drop(`vt:${s.score.key}`); else store.set(`vt:${s.score.key}`, measure); }, []);
  const player = usePlayer({ session, scale, levels, voice: activeVoice, shift: activeShift, backing: harmony.mode === 'both' ? backing : undefined, offsetMs: global.offsetMs, awake: global.awake, onHalt, overlay: () => overlay.current, hud: () => hud.current });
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
    try { const s = instrumentSong(make(), global.instrument); leave(); next.current = then; setSong(s); setError(null); setPicking(null); setPanel('none'); setNote(''); setHideSave(false); goPractice(); return true; }
    catch (e) { setPanel('none'); goPractice(); setError(e instanceof ImportError ? { text: e.message, hint: e.hint } : { text: `Không đọc được tệp: ${e instanceof Error ? e.message : String(e)}` }); return false; }
  }, [leave, goPractice, setPanel, global.instrument]);
  // Chạy sau hiệu ứng của bộ phát, khi bộ phát đã nhận bài mới
  useEffect(() => {
    const todo = next.current; if (home || !todo) return; next.current = null;
    if (todo === 'phat') { toggle(); return; }
    const at = store.get<number>(`vt:${score.key}`); if (at !== null) restore(at);
  }, [session, home, score, toggle, restore]);
  const reload = useCallback(async () => { try { setSaved(await library.list()); } catch { setSaved([]); } }, []);
  const save = async (s: Song, quiet = false, input?: ReviewInput, replace?: string) => {
    const check = input ? scanNotice(input, s.score) : null;
    const number = (i: number) => s.score.measures[i]!.number;
    const review = check ? [
      ...check.missing,
      ...(check.time ? [`Chưa xác nhận số chỉ nhịp. Máy gợi ý ${check.time}.`] : []),
      ...(check.guessed.length ? [`Có gợi ý chưa áp dụng ở ${few(check.guessed.map(number))}.`] : []),
      ...(check.doubts.length ? [`Đối chiếu với bản gốc ở ${few(check.doubts.map(number))}.`] : []),
    ] : undefined;
    const from = s.src.kind === 'tam' ? s.src.from : 'tep';
    try { await library.put({ key: s.score.key, title: s.score.title, xml: s.score.xml, source: from, review, savedAt: Date.now() }, replace); setSong((c) => (c.score.key === s.score.key ? { ...c, src: { kind: 'luu' } } : c)); if (!quiet) setNote('Đã lưu bài trên máy này.'); await reload(); }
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
    void save(now, !edited, input, edited ? old?.key : undefined);
  };
  const resume = useCallback(async () => {
    const l = store.get<GlobalPrefs>('chung')?.last; if (!l) { goPractice(); return; }
    if (l.kind === 'mau') { load(() => openSample(l.id)); return; }
    let s: SavedSong | undefined; try { s = await library.get(l.id); } catch { /* bị chặn lưu trữ */ }
    if (s) load(() => open(s.xml, { kind: 'luu' }));
    else { goPractice(); setError({ text: `Không còn thấy bài "${l.title}" trên máy này.`, hint: 'Trình duyệt có thể đã dọn dữ liệu. Hãy mở lại từ tệp gốc.' }); setGlobal((g) => ({ ...g, last: null })); }
  }, [goPractice, load]);
  const choosePractice = (id: string, mode: PracticeConfig['mode']) => {
    unlock();
    const echo = mode === 'echo';
    const ok = load(() => {
      const item = saved.find((s) => s.key === id);
      const s = id === 'pending' ? song : item ? open(item.xml, { kind: 'luu' }) : openSample(id);
      return { ...s, prefs: { ...s.prefs, cfg: { ...s.prefs.cfg, mode } } };
    }, echo ? 'phat' : 'mo-lai');
    if (ok && !echo) { setAt(window.innerWidth / 2); setPanel('tempo'); }
  };
  const tryNow = () => {
    unlock();
    const selected = SAMPLE_BY_PROFILE[global.instrument ?? ''];
    if (selected) { choosePractice(selected, 'echo'); return; }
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
  useEffect(() => { const back = () => { if (atPractice()) setHome(false); else { leave(); next.current = 'mo-lai'; setPanel('none'); setHome(true); } }; window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, [leave, setPanel]);
  const goHome = () => {
    if ((history.state as { tap?: number } | null)?.tap) { history.back(); return; }
    // Mở thẳng vào trang tập thì phía sau không có màn hình đầu để quay lại
    history.replaceState(null, '', location.pathname + location.search); leave(); next.current = 'mo-lai'; setPanel('none'); setHome(true);
  };
  const importFile = useCallback(async (f: File) => { if (CAN_SCAN && isScan(f)) { leave(); setError(null); setScanFiles([f]); setPanel('scan'); return; } const b = new Uint8Array(await f.arrayBuffer()); load(() => open(extractXml(b, f.name), { kind: 'tam', from: 'tep' })); }, [load, leave, setPanel]);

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
      if (e.key === 'Escape' && !t.closest('[data-keycap],.scan')) { setPicking(null); setPanel('none'); return; }
      // Thanh trượt chỉ cần phím mũi tên, nên phím cách vẫn là phát hoặc dừng
      if (home || e.repeat || e.ctrlKey || e.metaKey || e.altKey || t.closest('input:not([type=range]),select,textarea,[data-keycap],.scan')) return;
      const act = Object.entries(global.keys).find(([, code]) => code === e.code)?.[0];
      if (!act) return;
      e.preventDefault();
      if (t instanceof HTMLButtonElement) t.blur();
      if (act === 'toggle') toggle(); else if (act === 'toA') toA(); else setScale((x) => x + (act === 'faster' ? 0.05 : -0.05));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [home, global.keys, toggle, toA, setScale, setPanel]);
  // Đổi ô đầu thì cuộn bản nhạc tới đúng chỗ đó
  useEffect(() => { painter.reset(); }, [cfg.from, painter]);

  const base = tempoAt(score, cfg.from), bi = beatInfo(score.measures[cfg.from]!.time), perBeat = num(bi.len);
  const bpm = (base * scale) / perBeat, unit = bi.compound ? '♩.' : { 4: '𝅝', 2: '𝅗𝅥', 1: '♩', 0.5: '♪' }[perBeat] ?? '♩';
  const no = (i: number) => score.measures[i]!.number;
  const severe = score.warnings.filter((w) => w.severe);
  const sourcePart = score.parts[cfg.part]!;
  const sourceId = guessProfile(sourcePart, score);
  const notes = [
    ...(src.kind === 'luu' ? saved.find((x) => x.key === score.key)?.review ?? [] : []),
    ...(prefs.profile === 'trong' && !sourcePart.percussion ? ['Tệp thiếu phần trống. Phát tiết tấu nốt bằng tiếng gõ, không tự tạo điệu trống.'] : []),
    ...(global.instrument && sourceId !== 'khac' && sourceId !== prefs.profile ?
      [`Đang tập phần ${sourcePart.name} với lựa chọn ${profileOf(prefs.profile).name}. Giữ nguyên nốt và chuyển âm của tệp. Đổi bè trong Tùy chỉnh → Phần tập.`] : []),
    ...severe.map((w) => (w.measure === null ? w.text : `Ô ${no(w.measure)}: ${w.text}`)), ...session.perf.notices,
    ...(outside && !rhythm && !levels.sing.mute ? [`${outside} nốt vượt tầm giọng và sẽ không được hát. Đổi giọng hoặc chọn Vừa giọng trong Xướng âm.`] : []),
    ...([levels.sing, levels.click, levels.count].every((l) => l.mute || l.vol === 0) ? ['Đã tắt mọi âm thanh. Mở Âm thanh để bật lại.'] : []),
    ...(player.voiceError ? [player.voiceError] : []),
    ...(score.tempoMissing ? [`Bản nhạc không ghi tốc độ ở đầu bài; đang dùng ${Math.round(score.tempos[0]!.qpm)} nốt đen/phút, bạn sửa được ở ô tốc độ.`] : []),
  ];
  const scanned = scan && scan.key === score.key ? scanNotice(scan.input, score) : null;
  const playing = state === 'playing' || state === 'loading';
  useEffect(() => { setBusy(playing); }, [playing]);
  const range = `Ô ${no(cfg.from)}–${no(cfg.to)}`, tempo = `${unit} = ${Math.round(bpm)}`, lastId = src.kind === 'mau' ? src.id : src.kind === 'luu' ? score.key : '';
  useEffect(() => { if (!home && !booting && lastId) setGlobal((g) => ({ ...g, last: { kind: src.kind === 'mau' ? 'mau' : 'luu', id: lastId, title: score.title, range, bpm: tempo } })); }, [home, booting, lastId, src.kind, score.title, range, tempo]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 6000); return () => clearTimeout(t); }, [note]);

  const show = panel !== 'none' ? panel : leaving, out = panel === 'none', close = () => setPanel('none');
  const openDock = (p: DockPanel, x: number) => { setAt(x); setPicking(null); setPanel(panel === p ? 'none' : p); };
  const lib: LibraryProps = {
    canScan: CAN_SCAN, saved, current: home ? null : src.kind === 'mau' ? { kind: 'mau', id: src.id } : { kind: src.kind, id: score.key },
    onFile: () => fileInput.current?.click(), onScan: () => { leave(); setScanFiles([]); setPanel('scan'); },
    onSaved: (s) => load(() => open(s.xml, { kind: 'luu' })), onSample: (id) => load(() => openSample(id)),
    onRemove: (s) => { void library.remove(s.key).then(reload); if (s.key === score.key) setSong((c) => ({ ...c, src: { kind: 'tam', from: s.source } })); if (global.last?.id === s.key) setGlobal((g) => ({ ...g, last: null })); },
  };
  const toLab = (from: Panel) => { leave(); setPanel('lab', from); };
  const otherPart = harmony.mode !== 'main' && harmony.backing.some((n) => n.part !== cfg.part);
  const visiblePart = prefs.soloView && score.parts.length > 1 && !otherPart ? cfg.part : null;

  return (
    <div className="app" data-stage={stage.id} data-motion={global.motion} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void importFile(f); }}>
      <Stage key={stage.id} id={stage.id} live />
      <div className="bar" inert={home}>
        <button type="button" className="round flat" aria-label="Về màn hình đầu" onClick={goHome}><Icon n="back" /></button>
        <button type="button" className="title" aria-label={`Bài nhạc: ${score.title}`} aria-expanded={panel === 'songs'} onClick={() => setPanel(panel === 'songs' ? 'none' : 'songs')}><b>{global.instrument ? profileOf(prefs.profile).name + ' · ' : ''}{score.title}</b><Icon n="down" /></button>
        <button type="button" className="round flat" aria-label="Tùy chỉnh" aria-expanded={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')}><Icon n="sliders" /></button>
      </div>
      <div className="hud" ref={hud} data-testid="hud" data-kind="idle" inert={home}>
        <div className="turn"><strong data-h="turn" /><span data-h="next" /></div>
        <div className="lamps" data-h="lamps" />
        <div className="note"><strong data-h="main" data-testid="main" /><span data-h="sub" data-testid="sub" /></div>
        <div className="meta"><span data-h="then" /><span data-h="chord" /></div>
        <i className="hold"><i data-h="hold" /></i>
      </div>

      <main inert={home} data-pick={picking ? '' : undefined}>
        <ScoreView score={score} from={cfg.from} to={cfg.to} pickFirst={picking?.first ?? null} soloPart={visiblePart} zoom={prefs.zoom}
          overlay={overlay} onLayout={onLayout} onMeasure={onMeasure} onError={onViewError} />
        {picking && <div className="stack"><div className="toast" role="status"><Icon n="tap" /><span>{picking.first === null ? 'Chạm vào ô đầu của đoạn cần tập' : `Ô đầu là ${no(picking.first)}. Chạm vào ô cuối`}</span><button type="button" className="btn small" onClick={() => setPicking(null)}>Thôi</button></div></div>}
        {!home && !playing && !error && !picking && <div className="stack">
          <UpdateBar onSave={leave} />
          {state === 'interrupted' ? <div className="toast" role="status"><span>Đang dừng giữa bài.</span><button type="button" className="btn small gold" onClick={toggle}>Tiếp tục có đếm vào</button></div>
            : scanned && !hideScan ? <div className="toast tall" role="status" data-testid="scan-note"><span><b>Đã đọc xong {score.measures.length} ô.{scanned.guessed.length || scanned.missing.length || scanned.doubts.length || scanned.time ? ' Nên kiểm tra trước khi tập.' : ' Bấm Phát để tập.'}</b>{scanned.missing.map((x) => ` ${x}.`)}{scanned.time && ` Không thấy số chỉ nhịp, gợi ý ${scanned.time}. Hãy đặt nhịp trong Xem và sửa.`}{scanned.guessed.length > 0 && ` Có gợi ý chưa áp dụng ở ${few(scanned.guessed.map(no))}.`}{scanned.doubts.length > 0 && ` Có thể còn sai ở ${few(scanned.doubts.map(no))}.`}</span><button type="button" className="btn small" onClick={() => { leave(); setPanel('review'); }}>Xem và sửa</button><button type="button" className="round flat x" aria-label="Đóng" onClick={() => setHideScan(true)}><Icon n="close" /></button></div>
            : src.kind === 'tam' && !hideSave ? <div className="toast" role="status"><span>Lưu bài này cho lần sau?</span><span className="pair"><button type="button" className="btn small gold" onClick={() => void save(song, false, scan?.key === score.key ? scan.input : undefined)}>Lưu trên máy này</button><button type="button" className="btn small" onClick={() => setHideSave(true)}>Để sau</button></span></div>
            : note ? <div className="toast slim" role="status"><Icon n="check" /><span>{note}</span></div>
            : null}
          {notes.length > 0 && (!scanned || hideScan) && <details className="notes" data-testid="notes"><summary>{notes.length} điều cần biết trước khi phát<Icon n="down" /></summary><ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul></details>}
        </div>}
        {error && <div className="stack"><div className="toast tall bad" role="alert"><span><b>{error.text}</b>{error.hint && <p>{error.hint}</p>}</span><button type="button" className="round flat x" aria-label="Đóng" onClick={() => setError(null)}><Icon n="close" /></button></div></div>}
        {drag && <div className="drop">Thả tệp .musicxml, .xml, .mxl{CAN_SCAN ? ', ảnh hoặc PDF' : ''} vào đây</div>}
      </main>

      {show && show in DOCK && <div className={`veil light${out ? ' out' : ''}`} onClick={close} />}
      <Dock score={score} from={cfg.from} to={cfg.to} loop={cfg.loop} hidden={home} play={playing ? 'Tạm dừng' : state === 'idle' ? 'Phát' : 'Tiếp tục'} open={panel in DOCK ? (panel as DockPanel) : null}
        keys={{ range, tempo: String(Math.round(bpm)), mode: cfg.mode === 'steady' ? 'Dẫn nhịp' : 'Nghe mẫu', sound: rhythm ? 'Tiết tấu' : levels.sing.mute ? 'Không hát' : harmony.mode === 'both' ? 'Hai giọng' : voiceOf(activeVoice).name }}
        unit={unit} onToggle={toggle} onStart={toA} onLoop={() => setCfg({ loop: !cfg.loop })} onSeek={seek} onOpen={openDock}>
        {show && DOCK[show] && <Sheet title={DOCK[show]} kind="dock" out={out} at={at} onClose={close}>
          {show === 'range' ? <RangeSheet score={score} cfg={cfg} setCfg={setCfg} onTap={() => { setPicking({ first: null }); close(); }} />
            : show === 'tempo' ? <TempoSheet unit={unit} base={base / perBeat} scale={scale} setScale={setScale} />
            : show === 'mode' ? <ModeSheet cfg={cfg} setCfg={setCfg} />
            : <SoundSheet harmony={harmony} second={second} setSecond={(backingVoice) => setGlobal((g) => ({ ...g, backingVoice }))} prefs={prefs} patch={patch} voice={`${voiceOf(voice).name}${global.voicePick === 'auto' ? ', tự chọn' : ''}`} rhythm={rhythm} onLab={() => toLab('sound')} />}
        </Sheet>}
      </Dock>

      <input ref={fileInput} type="file" hidden accept=".musicxml,.xml,.mxl" data-testid="file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f); }} />
      <Curtain key={`man-${stage.id}`} id={stage.id} open={!home} />
      {home && <Home instrument={global.instrument ?? ''}
        onInstrument={(instrument) => { setGlobal((g) => ({ ...g, instrument })); setSong((s) => instrumentSong(s, instrument)); }}
        pending={src.kind === 'tam' ? score.title : null} last={global.last} onTry={tryNow} onChoose={choosePractice} onResume={() => { unlock(); void resume(); }} onHelp={() => setPanel('help')} onStage={() => setPanel('stage')} lib={lib} />}

      {show && ['songs', 'settings', 'help', 'stage', 'lab'].includes(show) && <div className={`veil${out ? ' out' : ''}`} onClick={close} />}
      {show === 'songs' && <Sheet title="Bài nhạc" kind="full" out={out} onClose={close} done="Đóng">
        {src.kind === 'tam' && <button type="button" className="btn gold wide" onClick={() => { close(); void save(song, false, scan?.key === score.key ? scan.input : undefined); }}>Lưu “{score.title}” trên máy này</button>}
        {scanned && <button type="button" className="btn wide" onClick={() => { leave(); setPanel('review'); }}><Icon n="pencil" />Xem và sửa bản máy đọc</button>}
        <Library {...lib} />
      </Sheet>}
      {show === 'settings' && <Settings score={score} prefs={prefs} patch={patch} setCfg={setCfg} global={global} setGlobal={setGlobal} autoVoice={pickVoice(midis)} sings={{ voice: activeVoice, shift: activeShift, outside, total: (backingOnly ? 0 : midis.length) + (backing ? harmony.backing.length : 0), error: player.voiceError }} playing={playing} out={out} tab={tab} onTab={setTab} onStage={() => setPanel('stage', 'settings')} onLab={() => toLab('settings')} onHelp={() => setPanel('help', 'settings')} onClose={close}
        onProfile={(id) => { setGlobal((g) => ({ ...g, instrument: id })); setSong((s) => instrumentSong(s, id)); }}
        onPart={(i) => patch((x) => { const d = defaults(score, i, x.cfg.from, x.cfg.to);
          if (global.instrument) return { ...x, cfg: { ...x.cfg, melodyOnly: false, part: i, staff: 0, voice: '', singStaff: d.cfg.singStaff, backingLine: undefined } };
          return { ...x, profile: d.profile, levels: { ...x.levels, sing: { ...x.levels.sing, mute: d.levels.sing.mute } }, cfg: { ...x.cfg, melodyOnly: false, part: i, staff: 0, voice: '', singStaff: d.cfg.singStaff, timbre: d.cfg.timbre, countMode: d.cfg.countMode } }; })}
        onClear={() => { leave(); store.clear(); setSaved([]); setGlobal(GLOBAL); setSong({ score, src: src.kind === 'luu' ? { kind: 'tam', from: 'tep' } : src, prefs: defaults(score, 0, 0, score.measures.length - 1) }); library.clear().catch(() => setError({ text: 'Trình duyệt chưa cho xóa các bài đã lưu.', hint: 'Hãy đóng các tab khác của app rồi thử lại.' })); }} />}
      {show === 'help' && <Help out={out} onClose={close} onBack={back === 'none' ? undefined : () => setPanel(back)} />}
      {show === 'stage' && <Sheet title="Sân khấu" kind="full" out={out} onClose={close} onBack={back === 'none' ? undefined : () => setPanel(back)}><p className="hint">Chạm để đổi ngay, kể cả khi đang phát. Khuông nhạc luôn giữ nền sáng để dễ đọc.</p><StageGrid value={stage.id} onPick={setStage} /></Sheet>}
      {show === 'lab' && <VoiceLab pick={global.voicePick} auto={pickVoice(midis)} out={out} onPick={(voicePick) => setGlobal((g) => ({ ...g, voicePick }))} onClose={close} onBack={() => setPanel(back)} />}
      {panel === 'scan' && ScanFlow && <Suspense fallback={<div className="scan"><p className="center">Đang mở…</p></div>}><ScanFlow files={scanFiles} onClose={close} onUse={openScan} /></Suspense>}
      {panel === 'review' && scan && Review && <Suspense fallback={<div className="scan"><p className="center">Đang mở…</p></div>}><div className="scan"><Review input={scan.input} voicePick={global.voicePick} onBack={close} onUse={(xml, map, guess) => openScan({ ...scan.input, xml, map, guess, time: /<time[\s>]/.test(xml) ? null : scan.input.time }, true)} /></div></Suspense>}
    </div>
  );
}
