import { useCallback, useEffect, useRef, useState } from 'react';
import { ImportError, extractXml } from '../../importer/loadFile';
import { XmlEditor } from '../../importer/editXml';
import { suggestRepairs } from '../../importer/autofix';
import { mergeParts } from '../../importer/merge';
import { matchMeasures, missedStaves, parseOmr } from '../../importer/omr';
import { cancelJob, jobFile, omrStatus, pollJob, startJob, type OmrStatus } from './api';
import { browserOmr, diedLastTime, linesToInfo, readInBrowser, type BrowserOmr } from './browser';
import { Icon } from '../icons';
import { jianpuToXml } from '../../importer/nhacso/toXml';
import { PagePrep } from './PagePrep';
import { finalPage, grayOf, readPages, type FinalPage, type ScanPage } from './pages';
import { readNumbers } from './numbers';
import type { ReviewInput } from './Review';

type Stage = { k: 'tonic'; use(tonic: string): void } | { k: 'pages' } | { k: 'run'; text: string; p: number } | { k: 'pick'; list: ReviewInput[] };
const numbers = (xml: string) => [...(new DOMParser().parseFromString(xml.replace(/<!DOCTYPE[^>]*>/i, ''), 'application/xml').querySelector('part')?.querySelectorAll('measure') ?? [])].map((m) => m.getAttribute('number') ?? '');
const say = (e: unknown) => (e instanceof ImportError && e.hint ? `${e.message} ${e.hint}` : e instanceof Error ? e.message : String(e));

export function ScanFlow({ files, onUse, onClose }: { files: File[]; /** Nơi nhận giữ luôn ảnh các trang và tự giải phóng */ onUse(input: ReviewInput): void; onClose(): void }) {
  const [status, setStatus] = useState<OmrStatus | null | 'wait'>('wait'), [own, setOwn] = useState<BrowserOmr | null>(null), [died] = useState(diedLastTime);
  const [pages, setPages] = useState<ScanPage[]>([]), [at, setAt] = useState(0), [stage, setStage] = useState<Stage>({ k: 'pages' }), [err, setErr] = useState(''), [busy, setBusy] = useState('');
  const pick = useRef<HTMLInputElement>(null), job = useRef<string | null>(null), halt = useRef<AbortController | null>(null), alive = useRef(true), urls = useRef<FinalPage[]>([]), first = useRef(files);
  const check = useCallback(() => void (async () => { const s = await omrStatus(), o = s?.found && !s.tooOld ? null : await browserOmr(); if (alive.current) { setOwn(o); setStatus(s); } })(), []);
  const add = useCallback(async (fs: File[]) => {
    setErr('');
    for (const f of fs) try { setBusy(`Đang mở ${f.name}`); const p = await readPages(f, setBusy); if (!alive.current) return; setPages((x) => [...x, ...p].slice(0, 40)); } catch (e) { setErr(say(e)); }
    setBusy('');
  }, []);
  const free = () => { urls.current.forEach((p) => URL.revokeObjectURL(p.url)); urls.current = []; };
  useEffect(() => { alive.current = true; check(); const f = first.current; first.current = []; if (f.length) void add(f); return () => { alive.current = false; if (job.current) void cancelJob(job.current); halt.current?.abort(); free(); }; }, [add, check]);

  const hand = (x: ReviewInput) => { urls.current = []; const r = suggestRepairs(x.xml, x.map), e = new XmlEditor(r.xml); e.setTitle(x.title || 'Bản nhạc từ ảnh'); onUse({ ...x, xml: e.toString(), map: r.map, guess: r.guess, time: r.time }); };
  const run = async () => {
    setErr(''); halt.current = null; setStage({ k: 'run', text: 'Đang chuẩn bị ảnh', p: 0 }); free();
    try {
      const fin: FinalPage[] = []; for (const p of pages) fin.push(await finalPage(p)); urls.current = fin;
      const name = (pages[0]?.name ?? '').replace(/, trang \d+$/, '').replace(/\.[a-z0-9]+$/i, '');
      // Nhạc số hay nhạc nốt thì app tự nhận ra. Bộ đọc nhạc số hỏng cũng không cản việc đọc nhạc nốt.
      const h = (halt.current = new AbortController()), show = (text: string, p: number) => { if (alive.current && !h.signal.aborted) setStage({ k: 'run', text, p }); };
      const so = await readNumbers(fin, show, h.signal).catch((e: unknown) => { if (h.signal.aborted || !canStaff) throw e; return null; });
      if (!alive.current || h.signal.aborted) return;
      if (so) {
        const list = so.map((p) => p ?? { rows: [], head: { tonic: null, time: null, tempo: null }, size: 0 });
        const firstMusic = list.find((p) => p.rows.length > 0)!;
        const applyTonic = (tonic: string) => {
          firstMusic.head = { ...firstMusic.head, tonic };
          try {
            const r = jianpuToXml(list, name, fin);
            hand({ xml: r.xml, title: name, map: r.map, info: r.info, pages: fin, missed: [], lost: [] });
          } catch (e) { setErr(say(e)); setStage({ k: 'pages' }); }
        };
        if (firstMusic.head.tonic) applyTonic(firstMusic.head.tonic);
        else setStage({ k: 'tonic', use: applyTonic });
        return;
      }
      if (!canStaff) throw new Error('App không thấy nhạc số trong ảnh này. Nhạc nốt trên khuông năm dòng thì cần bộ đọc nói ở bên dưới. Nếu đúng là nhạc số, hãy chụp thẳng, đủ sáng và thấy rõ các con số.');
      if (own) {
        const r = await readInBrowser(own, fin.map((f) => f.blob), show, h.signal);
        if (!alive.current || h.signal.aborted) return;
        const m = linesToInfo(r, fin, numbers(r.musicXml).length), missed: ReviewInput['missed'] = [];
        // homr chỉ cho biết chỗ của khuông trên cùng mỗi dòng, nên chỉ dò được khuông bị sót ở trang một khuông mỗi dòng
        for (let i = 0; i < fin.length; i++) { const known = m.info.systems.filter((x) => x.page === i); if (known.length && r.pages.find((x) => x.file === i + 1)?.staves === known.length) missed.push(...missedStaves(await grayOf(fin[i]!), fin[i]!.w, fin[i]!.h, known).map((b) => ({ ...b, page: i }))); }
        hand({ xml: r.musicXml, title: name, ...m, pages: fin, missed, lost: [] }); return;
      }
      let j = await startJob(fin.map((f) => f.blob)); job.current = j.id;
      while (j.state === 'queued' || j.state === 'running') { await new Promise((r) => setTimeout(r, 700)); if (!alive.current || job.current !== j.id) return; j = await pollJob(j.id); setStage({ k: 'run', text: j.state === 'queued' ? 'Đang chờ lượt trước' : 'Audiveris đang đọc bản nhạc', p: j.progress }); }
      if (j.state === 'failed') throw new Error(j.error ?? 'Không nhận dạng được.');
      const omr = j.files.find((f) => /\.omr$/i.test(f.name))!, info = parseOmr(await jobFile(j.id, omr.i)), missed: ReviewInput['missed'] = [];
      for (let i = 0; i < fin.length; i++) missed.push(...missedStaves(await grayOf(fin[i]!), fin[i]!.w, fin[i]!.h, info.systems.filter((s) => s.page === i)).map((b) => ({ ...b, page: i })));
      const xmls = j.files.filter((f) => /\.mxl$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })), list: ReviewInput[] = [];
      for (const [k, f] of xmls.entries()) {
        const xml = extractXml(await jobFile(j.id, f.i), f.name), { map, lost } = matchMeasures(info.scores[Number(/mvt(\d+)\.mxl$/i.exec(f.name)?.[1] ?? k + 1) - 1] ?? [], numbers(xml));
        list.push({ xml, title: xmls.length > 1 ? `${name}, phần ${k + 1}` : name, info, pages: fin, missed, lost, map });
      }
      // Phần có trong .omr mà Audiveris không xuất ra: báo là bị mất, không im lặng bỏ qua
      list.at(-1)?.lost.push(...info.scores.slice(xmls.length).flat());
      void cancelJob(j.id); job.current = null;
      const all = mergeParts(list), whole = all && { ...list[0]!, ...all, title: name };
      if (alive.current) { const one = list.length === 1 ? list[0]! : whole; if (one) hand(one); else setStage({ k: 'pick', list }); }
    } catch (e) { if (alive.current && !halt.current?.signal.aborted) { setErr(say(e)); setStage({ k: 'pages' }); } job.current = null; }
  };
  const stop = () => { halt.current?.abort(); const id = job.current; job.current = null; if (id) void cancelJob(id); setStage({ k: 'pages' }); };
  const cur = pages[Math.min(at, pages.length - 1)];
  const canStaff = status !== 'wait' && (!!own || (!!status?.found && !status.tooOld));

  return <div className="scan" role="dialog" aria-label="Nhập ảnh hoặc PDF">
    <div className="rtop"><button type="button" className="round" aria-label="Đóng" onClick={onClose}><Icon n="close" /></button><h2>Ảnh hoặc PDF</h2></div>
    {err && <p className="gap bad" role="alert">{err}</p>}
    {stage.k === 'run' && <div className="center run"><i className="reading" aria-hidden="true"><i /></i><p role="status"><b>{stage.text}</b></p><progress value={stage.p} max={1} /><p className="hint">{own ? 'Thường mất khoảng nửa phút đến một phút rưỡi mỗi trang. Giữ trang này mở và đừng khóa màn hình. Bản nhạc không rời máy bạn.' : 'Thường mất 10–60 giây mỗi trang. Mọi việc chạy trên máy tính này.'}</p><button type="button" className="btn" onClick={stop}>Dừng</button></div>}
    {stage.k === 'tonic' && <div className="center">
      <h3>Chưa đọc được cao độ của số 1</h3>
      <p>Đối chiếu ký hiệu đầu bài rồi chọn nốt tương ứng. Nếu chỉ tập tương đối, bạn có thể chọn Đô.</p>
      <div className="chipsrow four" role="group" aria-label="Cao độ số 1">
        {['C','bD','D','bE','E','F','#F','G','bA','A','bB','B'].map((key,i) =>
          <button key={key} type="button" onClick={() => stage.use(key)}>{['Đô','Rê♭','Rê','Mi♭','Mi','Fa','Fa♯','Sol','La♭','La','Si♭','Si'][i]}</button>)}
      </div>
      <button type="button" className="btn" onClick={stop}>Xem lại ảnh</button>
    </div>}
    {stage.k === 'pick' && <div className="center"><p>Máy đọc được {stage.list.length} phần nhưng số bè hoặc số khuông khác nhau, nên app chưa nối thành một bài được. Chọn phần muốn tập:</p>{stage.list.map((x) => <button key={x.title} type="button" className="btn wide" onClick={() => hand(x)}>{x.title} ({x.map.length} ô)</button>)}</div>}
    {stage.k === 'pages' && <div className="pages">
      {own && died && <p className="gap" role="note">Lần trước trang bị tắt khi đang đọc, có thể vì máy hết bộ nhớ. Hãy đóng các tab khác và đọc từng trang một.</p>}
      {own && own.need > 0 && <p className="gap" data-testid="modelsize">Lần đầu, app tải bộ đọc bản nhạc khoảng {Math.round(own.need / 1e6)} MB rồi giữ lại trên máy. Nên dùng Wi-Fi. Nhạc số (1 2 3) không cần tải.</p>}
      {status !== 'wait' && !canStaff && <ServiceHelp status={status} onRetry={check} />}
      {cur && <div className="ptabs">{pages.map((p, i) => <button key={p.id} type="button" className="chip" aria-pressed={p === cur} onClick={() => setAt(i)} title={p.name}>Trang {i + 1}</button>)}
        <button type="button" className="chip" onClick={() => pick.current?.click()}><Icon n="plus" />Thêm trang</button></div>}
      {cur ? <PagePrep key={cur.id} page={cur} onChange={(c) => setPages((x) => x.map((p) => (p.id === cur.id ? { ...p, ...c } : p)))} onRemove={() => { setPages(pages.filter((p) => p !== cur)); setAt(0); }} />
        : <div className="center"><button type="button" className="dropbox" onClick={() => pick.current?.click()}><Icon n="photo" /><b>Chọn ảnh hoặc PDF</b><span>Nhạc nốt hay nhạc số đều được, app tự nhận ra. Chụp thẳng, đủ sáng, rõ nét</span></button><p className="hint">Chưa đọc được bản viết tay. {own ? 'Chưa đọc được trống và TAB.' : 'Trống và TAB thường sai nhiều.'} Đọc xong là tập được ngay; ô nào máy nghi sai, app sẽ báo để bạn xem nếu muốn.</p></div>}
      {(cur || busy) && <div className="rfoot"><span role="status">{busy || `${pages.length} trang, khung sáng là phần sẽ đọc`}</span><button type="button" className="btn gold" disabled={!cur || status === 'wait' || !!busy} onClick={() => void run()}>Nhận dạng {pages.length > 1 ? `${pages.length} trang` : ''}</button></div>}
      <input ref={pick} type="file" hidden multiple data-testid="scanfile" accept="image/*,application/pdf,.pdf" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void add(f); }} />
    </div>}
  </div>;
}
function ServiceHelp({ status, onRetry }: { status: OmrStatus | null; onRetry(): void }) {
  return <div className="gap" role="note"><div>{!status ? <>Nhạc số (1 2 3) đọc được ngay ở đây. <b>Nhạc nốt trên khuông năm dòng cần mở app từ dịch vụ trên máy tính.</b> Trên Windows, bấm đúp <code>DemKIANO.bat</code> rồi dùng trang vừa mở. Cách khác cho mọi máy: mở ảnh bằng <a href="https://github.com/Audiveris/audiveris/releases" target="_blank" rel="noreferrer">Audiveris</a>, sửa nốt sai, xuất MusicXML rồi mở tệp đó ở mục Bài nhạc.</>
    : status.tooOld ? <><b>Audiveris {status.version} quá cũ.</b> Hãy cài bản {status.tested}.</>
    : <><b>Chưa thấy Audiveris trên máy.</b> Đây là phần mềm miễn phí (giấy phép AGPL) do bạn tự cài: tải bản {status.tested} tại <a href="https://github.com/Audiveris/audiveris/releases" target="_blank" rel="noreferrer">trang phát hành Audiveris</a>.</>}</div><button type="button" className="btn small" onClick={onRetry}>Kiểm tra lại</button></div>;
}
