import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { renderOffline, toWav } from '../../audio/offline';
import { octaveFor, pickVoice, VOICES, type VoiceId } from '../../audio/bank';
import { LENGTHS, XmlEditor } from '../../importer/editXml';
import type { Guess } from '../../importer/autofix';
import { extractXml } from '../../importer/loadFile';
import type { ScanInfo, ScanMeasure } from '../../importer/omr';
import { parseScore } from '../../importer/parseScore';
import type { Score } from '../../model/types';
import { Session } from '../../playback/session';
import { createOsmd, scoreFont, readLayout, type Layout } from '../scoreLayout';
import type { FinalPage } from './pages';
import { Icon } from '../icons';
import { missingOf } from './notice';

export interface ReviewInput { xml: string; title: string; map: (ScanMeasure | null)[]; info: ScanInfo; pages: FinalPage[]; missed: { page: number; x: number; y: number; w: number; h: number }[]; lost: ScanMeasure[]; /** Chỗ app tự đoán ở từng ô */ guess?: (Guess | null)[]; /** Số chỉ nhịp app tự suy vì bản in không đọc được */ time?: string | null }
interface Snap { xml: string; map: (ScanMeasure | null)[]; ok: boolean[]; edited: boolean[]; guess: (Guess | null)[] }
const fresh = (xml: string, map: (ScanMeasure | null)[], guess?: (Guess | null)[]): Snap => ({ xml, map, ok: map.map(() => false), edited: map.map(() => false), guess: map.map((_, i) => guess?.[i] ?? null) });
const parse = (xml: string): { score: Score | null; error: string } => { try { return { score: parseScore(xml), error: '' }; } catch (e) { return { score: null, error: e instanceof Error ? e.message : String(e) }; } };

const on = (vol: number) => ({ vol, mute: false });
/** Màn hình xem và sửa, không bắt buộc: dòng nhạc gốc ở trên, bản máy đọc ở dưới, sửa từng ô. */
export function Review({ input, voicePick, onUse, onBack }: { input: ReviewInput; voicePick: string; onUse(xml: string, map: (ScanMeasure | null)[], guess: (Guess | null)[]): void; onBack(): void }) {
  const { info, pages, lost } = input, missed = [...input.missed, ...lost];
  const [snap, setSnap] = useState<Snap>(() => fresh(new XmlEditor(input.xml, true).toString(), input.map, input.guess));
  const [past, setPast] = useState<Snap[]>([]);
  const [cur, setCur] = useState(() => { const d = input.map.findIndex((x) => x?.doubt); return d >= 0 ? d : Math.max(0, input.guess?.findIndex(Boolean) ?? 0); }), [part, setPart] = useState(0), [sel, setSel] = useState(0);
  const [whole, setWhole] = useState(false), [title, setTitle] = useState(input.title), [msg, setMsg] = useState('');
  const [time, setTime] = useState(''), [guide, setGuide] = useState(true), [sound, setSound] = useState<'' | 'dung' | 'phat'>('');
  const audio = useRef<HTMLAudioElement | null>(null), url = useRef('');
  const [leave, setLeave] = useState(false);
  const reup = useRef<HTMLInputElement>(null);
  const { score, error } = useMemo(() => parse(snap.xml), [snap.xml]);
  const ed = useMemo(() => new XmlEditor(snap.xml), [snap.xml]);
  const n = snap.map.length, m = Math.min(cur, n - 1), P = Math.min(part, (score?.parts.length ?? 1) - 1);

  const doubts = useMemo(() => snap.map.map((s, i) => {
    const d: string[] = [];
    if (s?.doubt && !snap.edited[i]) d.push(s.doubt);
    score?.warnings.filter((w) => w.severe && w.measure === i).forEach((w) => d.push(w.text));
    if (score) d.push(...ed.gaps(i));
    return [...new Set(d)];
  }), [snap, score, ed]);
  /** Các ô cùng dòng nhạc với ô đang xem */
  const line = useMemo(() => {
    const key = (i: number): number => { for (let j = i; j >= 0; j--) { const s = snap.map[j]; if (s) return s.system; } return -1; };
    const k = key(m), has = snap.map.some(Boolean); let a = m, b = m;
    if (!has) { a = Math.floor(m / 4) * 4; b = Math.min(n - 1, a + 3); }
    else { while (a > 0 && key(a - 1) === k) a--; while (b < n - 1 && key(b + 1) === k) b++; }
    return { a, b, system: k };
  }, [snap.map, m, n]);

  const go = useCallback((i: number) => { setCur(Math.max(0, Math.min(n - 1, i))); setSel(0); setMsg(''); }, [n]);
  const commit = useCallback((next: Snap) => { setPast((p) => [...p.slice(-49), snap]); setSnap(next); }, [snap]);
  const edit = (f: (e: XmlEditor) => unknown) => {
    const e = new XmlEditor(snap.xml), r = f(e), at = (a: boolean[], v: boolean) => a.map((x, i) => (i === m ? v : x));
    commit({ ...snap, xml: e.toString(), edited: at(snap.edited, true), guess: snap.guess.map((g, i) => i === m ? null : g), ok: at(snap.ok, false) });
    if (typeof r === 'number') setSel(r); setMsg('');
  };
  /** Sửa ảnh hưởng nhiều ô thì đánh dấu lại các ô đó */
  const editAll = (from: number, f: (e: XmlEditor) => void) => { const e = new XmlEditor(snap.xml); f(e); commit({ ...snap, xml: e.toString(), ok: snap.ok.map((x, i) => x && i < from), guess: snap.guess.map((g, i) => i >= from ? null : g), edited: snap.edited.map((x, i) => x || i >= from) }); };
  const splice = <T,>(a: T[], i: number, del: number, ...v: T[]) => { const c = [...a]; c.splice(i, del, ...v); return c; };
  const addMeasure = () => { const e = new XmlEditor(snap.xml); e.insertMeasure(m); commit({ xml: e.toString(), map: splice(snap.map, m + 1, 0, null), ok: splice(snap.ok, m + 1, 0, false), edited: splice(snap.edited, m + 1, 0, true), guess: splice(snap.guess, m + 1, 0, null) }); setCur(m + 1); setSel(0); };
  const delMeasure = () => { if (n < 2) return; const e = new XmlEditor(snap.xml); e.deleteMeasure(m); commit({ xml: e.toString(), map: splice(snap.map, m, 1), ok: splice(snap.ok, m, 1), edited: splice(snap.edited, m, 1), guess: splice(snap.guess, m, 1) }); go(Math.min(m, n - 2)); };
  const applySuggestion = () => {
    const proposal = snap.guess[m]?.proposed;
    if (proposal) { edit((e) => e.restoreMeasure(m, proposal)); setSel(0); }
  };
  const dismiss = () => commit({ ...snap, guess: snap.guess.map((g, i) => i === m ? null : g) });
  const undo = () => { const l = past.at(-1); if (l) { setSnap(l); setPast(past.slice(0, -1)); setSel(0); } };

  const nextTodo = (ok: boolean[]) => { for (let k = 1; k <= n; k++) { const i = (m + k) % n; if (!ok[i] && doubts[i]!.length) return i; } return -1; };
  const approve = () => { const ok = snap.ok.map((x, i) => x || i === m); setSnap({ ...snap, ok, guess: snap.guess.map((g, i) => i === m ? null : g) }); const t = nextTodo(ok); if (t >= 0) go(t); };

  const warnCount = doubts.filter((d, i) => d.length && !snap.ok[i]).length;
  const missing = missingOf(input);

  const turn = useRef(0);
  const hush = useCallback(() => { turn.current++; audio.current?.pause(); audio.current = null; if (url.current) URL.revokeObjectURL(url.current); url.current = ''; setSound(''); }, []);
  const listen = async (a: number, b: number) => {
    if (!score) return; hush(); const me = turn.current, two = score.parts[P]!.staves > 1; setMsg(''); setSound('dung');
    // Tạo ngay trong lúc bấm để trình duyệt cho phát sau khi dựng tiếng xong
    const el = (audio.current = new Audio());
    try {
      const s = new Session(score, { readingOnly: true, from: a, to: b, mode: 'steady', loop: false, countBars: guide ? 1 : 0, recount: false, demoOnce: false, part: P, staff: 0, voice: '', singStaff: two ? 1 : 0, chordPick: 'high', nameBy: 'written', countMode: score.parts[P]!.percussion ? 'always' : 'rests', subdivide: false, modelInPlay: false, singInPlay: false, timbre: 'pluck' });
      const voice = VOICES.some((v) => v.id === voicePick) ? (voicePick as VoiceId) : pickVoice(s.sing.map((x) => x.midi!)), say = (vol: number) => ({ vol, mute: !guide });
      const wav = toWav(await renderOffline([s.at(0), s.at(1)].filter((x) => x !== null), { voice, shift: octaveFor(voice, s.sing.map((x) => x.midi!)), levels: { click: on(0.6), count: say(0.85), sing: on(0.8), model: on(0), accomp: on(0) } }));
      if (turn.current !== me) return;
      el.src = url.current = URL.createObjectURL(wav); el.onended = hush; await el.play(); if (turn.current === me) setSound('phat');
    } catch (e) { if (turn.current === me) { hush(); setMsg(`Không phát được: ${e instanceof Error ? e.message : String(e)}`); } }
  };
  useEffect(() => hush, [hush, snap.xml]);
  const dirty = past.length > 0;
  useEffect(() => { if (!dirty) return; const w = (e: BeforeUnloadEvent) => { e.preventDefault(); }; window.addEventListener('beforeunload', w); return () => window.removeEventListener('beforeunload', w); }, [dirty]);

  const save = () => { const e = new XmlEditor(snap.xml); e.setTitle(title.trim() || 'Bản nhạc từ ảnh'); return e.toString(); };
  const download = () => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([save()], { type: 'application/vnd.recordare.musicxml+xml' })); a.href = u; a.download = `${(title.trim() || 'ban-nhac').replace(/[\\/:*?"<>|]/g, '-')}.musicxml`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  const replace = async (f: File) => {
    try { const xml = extractXml(new Uint8Array(await f.arrayBuffer()), f.name), s = parseScore(xml), k = s.measures.length; commit(fresh(new XmlEditor(xml, true).toString(), Array.from({ length: k }, (_, i) => (k === input.map.length ? (input.map[i] ? { ...input.map[i], doubt: null } : null) : null)))); go(0); setMsg(k === input.map.length ? 'Đã nhập bản chỉnh. Hãy so lại với bản gốc.' : `Bản chỉnh có ${k} ô, bản máy đọc có ${input.map.length} ô, nên không khoanh được từng ô trên ảnh. Hãy đối chiếu bằng "Cả trang".`); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  };

  const items = score ? ed.list(P, m) : [], it = items[Math.min(sel, items.length - 1)], si = Math.min(sel, items.length - 1);
  const setLen = (q: number, dots: number, tri: boolean) => edit((e) => e.setLength(P, m, si, q, dots, tri));
  const q = LENGTHS.find((l) => l.type === it?.type)?.q ?? 1;
  const loc = snap.map[m] ?? snap.map.slice(0, m).reverse().find(Boolean) ?? null;
  const name = (i: number) => score?.measures[i]?.number ?? String(i + 1);

  return <div className="review">
    <div className="rtop">
      {leave ? <><b>Bỏ phần vừa sửa?</b><button type="button" className="btn small bad" onClick={onBack}>Bỏ và thoát</button><button type="button" className="btn small" onClick={() => setLeave(false)}>Sửa tiếp</button></> : <><button type="button" className="round" aria-label="Quay lại" onClick={() => (past.length ? setLeave(true) : onBack())}><Icon n="back" /></button>
      <input aria-label="Tên bài" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tên bài" />
      <button type="button" className="round" aria-label="Hoàn tác" onClick={undo} disabled={!past.length}><Icon n="undo" /></button></>}
    </div>
    {missing.length > 0 && <div className="gap" role="note"><div><b>{missing.join('. ')}.</b> Bấm "Cả trang" để xem chỗ khoanh đỏ. Bạn có thể thêm ô còn thiếu, hoặc sửa trong MuseScore rồi nhập lại.</div></div>}
    <div className="rbody">
      <section className="orig" aria-label="Bản gốc">
        <h3>Bản gốc <button type="button" className="chip" aria-pressed={whole} onClick={() => setWhole(!whole)}>Cả trang</button></h3>
        {whole || !loc ? <WholePages pages={pages} info={info} missed={missed} map={snap.map} cur={m} onPick={go} />
          : <Strip page={pages[loc.page]!} sys={info.systems[loc.system]!} map={snap.map} a={line.a} b={line.b} cur={m} doubts={doubts} guess={snap.guess} ok={snap.ok} onPick={go} name={name} />}
      </section>
      <section className="read" aria-label="Bản máy đọc"><h3>Bản máy đọc</h3>
        {score ? <Engraved score={score} a={line.a} b={line.b} cur={m} sel={{ part: P, el: si }} doubts={doubts} ok={snap.ok} onPick={go} onNote={(i, p, el) => { setCur(i); setPart(p); setSel(el); }} /> : <p role="alert">Chưa vẽ được bản này: {error} Bạn có thể hoàn tác hoặc nhập lại bản đã chỉnh.</p>}
      </section>
      <section className="fix" aria-label="Sửa ô">
        <div className="rnav"><button type="button" className="round" aria-label="Ô trước" onClick={() => go(m - 1)} disabled={!m}><Icon n="back" /></button><strong data-testid="cur">Ô {name(m)}{snap.ok[m] ? ' · đã xem' : ''}</strong><button type="button" onClick={() => go(m + 1)} disabled={m >= n - 1} className="round" aria-label="Ô sau"><Icon n="next" /></button></div>
        {doubts[m]!.length > 0 && <ul className="doubt" data-testid="doubt">{doubts[m]!.map((d) => <li key={d}>{d}</li>)}</ul>}
        {snap.guess[m] && <div className="guess" data-testid="guess"><p><b>Gợi ý chưa áp dụng</b> · {snap.guess[m].text.join('; ')}.</p><button type="button" className="btn small" onClick={applySuggestion}>Áp dụng cho ô này</button><button type="button" className="btn small" onClick={dismiss}>Giữ nguyên</button></div>}
        <div className="acts">{sound ? <button type="button" onClick={hush}>{sound === 'dung' ? 'Đang dựng tiếng, bấm để thôi' : 'Dừng nghe'}</button> : <><button type="button" onClick={() => void listen(m, m)}>Nghe ô này</button><button type="button" onClick={() => void listen(line.a, line.b)}>Nghe cả dòng</button><button type="button" onClick={() => void listen(m, n - 1)}>Nghe từ đây tới hết</button></>}
          <label className="keep"><input type="checkbox" checked={guide} onChange={(e) => { setGuide(e.target.checked); hush(); }} /> Đếm vào trước khi đọc</label></div>
        <button type="button" className="btn yes" onClick={approve}><Icon n="check" />Ô này đúng</button>
        {msg && <p className="hint" role="status">{msg}</p>}
        {score && <>
          {score.parts.length > 1 && <label className="row"><span>Bè đang sửa</span><select value={P} onChange={(e) => { setPart(Number(e.target.value)); setSel(0); }}>{score.parts.map((x) => <option key={x.index} value={x.index}>{x.name}</option>)}</select></label>}
          <div className="chips" role="listbox" aria-label="Các nốt trong ô">{items.map((x, i) => <button key={x.el} type="button" role="option" aria-selected={i === si} className={x.chord ? 'chord' : ''} onClick={() => setSel(i)}>{(i === 0 || items[i - 1]!.staff !== x.staff) && score.parts[P]!.staves > 1 && <em>Khuông {x.staff}</em>}<b>{x.label}</b>{!x.chord && <span>{x.length}</span>}</button>)}</div>
          {it && <div className="tools">
            <h4>Cao độ</h4><div><button type="button" disabled={!it.pitched} onClick={() => edit((e) => e.shift(P, m, si, 1))}>Lên bậc</button><button type="button" disabled={!it.pitched} onClick={() => edit((e) => e.shift(P, m, si, -1))}>Xuống bậc</button>
              {([[1, '♯'], [0, '♮'], [-1, '♭']] as const).map(([a, s]) => <button key={s} type="button" disabled={!it.pitched} aria-label={a > 0 ? 'Thăng' : a < 0 ? 'Giáng' : 'Bình'} onClick={() => edit((e) => e.alter(P, m, si, a))}>{s}</button>)}</div>
            <h4>Trường độ</h4><div>{LENGTHS.slice(0, 5).map((l) => <button key={l.type} type="button" aria-pressed={it.type === l.type} onClick={() => setLen(l.q, 0, false)}>{l.name}</button>)}<button type="button" aria-pressed={it.dots > 0} onClick={() => setLen(q, it.dots ? 0 : 1, false)}>chấm</button><button type="button" aria-pressed={it.triplet} onClick={() => setLen(q, 0, !it.triplet)}>chùm 3</button></div>
            <h4>Nốt đang chọn</h4><div><button type="button" onClick={() => edit((e) => e.insertAfter(P, m, si))}>Thêm nốt sau</button><button type="button" disabled={!it.pitched} onClick={() => edit((e) => e.addChord(P, m, si))}>Thêm vào hợp âm</button><button type="button" onClick={() => edit((e) => e.toggleRest(P, m, si))}>{it.rest ? 'Đổi thành nốt' : 'Đổi thành lặng'}</button><button type="button" onClick={() => { edit((e) => e.remove(P, m, si)); setSel(Math.max(0, si - 1)); }}>Xóa nốt</button></div>
          </div>}
        </>}
        <details><summary>Sửa cả ô, cả bè và nhập lại bản đã chỉnh<Icon n="down" /></summary>
          <div className="acts"><button type="button" onClick={addMeasure}>Thêm ô trống sau ô này</button><button type="button" onClick={delMeasure} disabled={n < 2}>Xóa ô này</button></div>
          <label className="row"><span>Số chỉ nhịp từ ô này</span><select value={time} onChange={(e) => { const [a, b] = e.target.value.split('/').map(Number); setTime(''); if (a && b) editAll(m, (x) => x.setTime(m, a, b)); }}><option value="">{score?.measures[m]?.time.label ?? 'Chọn'}</option>{['2/4', '3/4', '4/4', '2/2', '3/8', '6/8', '9/8', '12/8'].map((t) => <option key={t}>{t}</option>)}</select></label>
          {score && Array.from({ length: score.parts[P]!.staves }, (_, s) => <div className="row col" key={s}><span>Cả khuông {s + 1}<small>Khóa Sol guitar có số 8 nhỏ bên dưới thì hạ một quãng tám</small></span><span className="acts"><button type="button" onClick={() => editAll(0, (e) => e.octave(P, s + 1, -1))}>Hạ quãng 8</button><button type="button" onClick={() => editAll(0, (e) => e.octave(P, s + 1, 1))}>Nâng quãng 8</button></span></div>)}
          <p className="hint">Bản sai nhiều thì sửa trong MuseScore sẽ nhanh hơn: tải MusicXML về, chỉnh, xuất lại rồi nhập lại vào đây.</p>
          <div className="acts"><button type="button" onClick={download}>Tải MusicXML</button><button type="button" onClick={() => reup.current?.click()}>Nhập lại bản đã chỉnh</button></div>
          <input ref={reup} type="file" hidden data-testid="reup" accept=".musicxml,.xml,.mxl" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void replace(f); }} />
        </details>
      </section>
    </div>
    <div className="rfoot"><span role="status" data-testid="left">{warnCount ? `${n} ô, ${warnCount} ô nghi sai` : `${n} ô, không có ô nghi sai`}</span><button type="button" className="btn gold" disabled={!score} onClick={() => onUse(save(), snap.map.map((x, i) => (x && (snap.ok[i] || snap.edited[i]) ? { ...x, doubt: null } : x)), snap.guess)}>Dùng bản này để tập</button></div>
  </div>;
}

interface BoxProps { map: (ScanMeasure | null)[]; cur: number; onPick(i: number): void }
/** Dải ảnh của đúng dòng nhạc đang duyệt */
function Strip({ page, sys, map, a, b, cur, doubts, guess, ok, onPick, name }: BoxProps & { page: FinalPage; sys: { x: number; y: number; w: number; h: number }; a: number; b: number; doubts: string[][]; guess: (Guess | null)[]; ok: boolean[]; name(i: number): string }) {
  const host = useRef<HTMLDivElement>(null), pad = Math.max(sys.h * 0.4, sys.w * 0.055);
  const x = Math.max(0, sys.x - pad), y = Math.max(0, sys.y - pad), w = Math.min(page.w, sys.x + sys.w + pad) - x, h = Math.min(page.h, sys.y + sys.h + pad) - y;
  useEffect(() => { host.current?.querySelector('.cur')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [cur]);
  const pc = (v: number, of: number) => `${(v / of) * 100}%`;
  return <div className="strip" ref={host}><div className="stripbox" style={{ aspectRatio: `${w}/${h}` }}>
    <img src={page.url} alt="Dòng nhạc trên bản gốc" draggable={false} style={{ width: pc(page.w, w), left: pc(-x, w), top: pc(-y, h) }} />
    {map.slice(a, b + 1).map((s, k) => { const i = a + k; return s && <button key={i} type="button" className={`mbox${i === cur ? ' cur' : ''}${ok[i] ? ' ok' : doubts[i]!.length ? ' warn' : ''}`} aria-label={`Ô ${name(i)} trên bản gốc`} style={{ left: pc(s.x - x, w), top: pc(s.y - y - sys.h * 0.12, h), width: pc(s.w, w), height: pc(s.h + sys.h * 0.24, h) }} onClick={() => onPick(i)}><span>{ok[i] ? '✓' : doubts[i]!.length ? '?' : guess[i] ? '✎' : ''}</span></button>; })}
  </div></div>;
}
function WholePages({ pages, info, missed, map, cur, onPick }: BoxProps & { pages: FinalPage[]; info: ScanInfo; missed: ReviewInput['missed'] }) {
  return <div className="strip wholes">{pages.map((p, i) => { const st = (b: { x: number; y: number; w: number; h: number }, g = 0) => ({ left: `${((b.x - g) / p.w) * 100}%`, top: `${((b.y - g) / p.h) * 100}%`, width: `${((b.w + 2 * g) / p.w) * 100}%`, height: `${((b.h + 2 * g) / p.h) * 100}%` });
    return <div key={p.url} className="stripbox" style={{ aspectRatio: `${p.w}/${p.h}` }}><img src={p.url} alt={`Trang ${i + 1}`} style={{ width: '100%', left: 0, top: 0 }} />
      {map.map((s, k) => s && s.page === i && <button key={k} type="button" className={`mbox${k === cur ? ' cur' : ''}`} aria-label={`Ô thứ ${k + 1} trên trang`} style={st(s)} onClick={() => onPick(k)} />)}
      {missed.filter((x) => x.page === i).map((x, k) => <i key={k} className="missed" style={st(x, p.w * 0.012)}><b>Chưa đọc được</b></i>)}
      {!info.pagesRead.includes(i) && <i className="missed" style={{ inset: 0 }}><b>Trang này không đọc được</b></i>}</div>; })}</div>;
}
/** Vẽ lại đúng các ô của dòng đang duyệt bằng OSMD */
function Engraved({ score, a, b, cur, sel, doubts, ok, onPick, onNote }: { score: Score; a: number; b: number; cur: number; sel: { part: number; el: number }; doubts: string[][]; ok: boolean[]; onPick(i: number): void; onNote(m: number, part: number, el: number): void }) {
  const host = useRef<HTMLDivElement>(null), wrap = useRef<HTMLDivElement>(null), osmd = useRef<OpenSheetMusicDisplay | null>(null), loaded = useRef<Score | null>(null);
  const [st, setSt] = useState<{ score: Score; l: Layout } | null>(null), [w, setW] = useState(0), [err, setErr] = useState('');
  useEffect(() => { const e = wrap.current!, ro = new ResizeObserver(() => setW(e.clientWidth)); ro.observe(e); return () => ro.disconnect(); }, []);
  useEffect(() => {
    if (!w) return; let dead = false;
    void (async () => {
      try {
        const o = (osmd.current ??= createOsmd(host.current!));
        if (loaded.current !== score) { await scoreFont(); if (dead) return; await o.load(score.xml); loaded.current = score; } if (dead) return;
        // Đặt thẳng theo thứ tự ô: tùy chọn theo số ô của OSMD lệch một ô khi bài có ô lấy đà
        Object.assign(o.EngravingRules, { MinMeasureToDrawIndex: a, MinMeasureToDrawNumber: 0, MaxMeasureToDrawIndex: b, MaxMeasureToDrawNumber: Number.MAX_VALUE }); o.zoom = Math.min(1.1, Math.max(0.62, w / 900)); o.render();
        setSt({ score, l: readLayout(o, score, host.current!) }); setErr('');
      } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    })();
    return () => { dead = true; };
  }, [score, a, b, w]);
  const l = st?.score === score ? st.l : null;
  const key = (x: Score['notes'][number]) => `${x.part}|${x.staff}|${x.measure}|${Math.round((x.onset.n / x.onset.d) * 960)}|${x.written && !score.parts[x.part]!.percussion ? x.written.octave * 7 + 'CDEFGAB'.indexOf(x.written.step) : 'x'}`;
  return <div className="engr" ref={wrap}><div className="paper"><div ref={host} className="osmd" />{err && <p role="alert">Không vẽ được: {err}</p>}
    <div className="hits">{l && [...l.measures.values()].filter((x) => x.index >= a && x.index <= b).map((x) => <button key={x.index} type="button" className={`mbox${x.index === cur ? ' cur' : ''}${ok[x.index] ? ' ok' : doubts[x.index]?.length ? ' warn' : ''}`} aria-label={`Ô ${score.measures[x.index]!.number} bản máy đọc`} style={{ left: x.x, top: x.y - 12, width: x.w, height: x.h + 24 }} onClick={() => onPick(x.index)} />)}
      {l && score.notes.filter((x) => x.measure === cur).map((x) => { const q = l.notes.get(key(x)); return q && <button key={x.id} type="button" className={`nbox${x.part === sel.part && x.el === sel.el ? ' on' : ''}`} aria-label="Chọn nốt" style={{ left: q.x - 3, top: q.y - 3, width: q.w + 6, height: q.h + 6 }} onClick={() => onNote(cur, x.part, x.el)} />; })}</div></div></div>;
}
