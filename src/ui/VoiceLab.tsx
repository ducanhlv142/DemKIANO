import { useEffect, useRef, useState } from 'react';
import { voiceOf, VOICES, type VoiceId } from '../audio/bank';
import { renderOffline, toWav } from '../audio/offline';
import type { Levels } from '../audio/mixer';
import { parseScore } from '../importer/parseScore';
import { Session } from '../playback/session';
import { hasOffline } from '../pwa/offline';
import { Icon, PlayIcon } from './icons';
import { Group, Sheet } from './kit';

const L = (v: number) => ({ vol: v, mute: v === 0 });
const levels = (guide: boolean): Levels => ({ click: L(guide ? 0.5 : 0), count: L(guide ? 0.85 : 0), sing: L(0.9), model: L(0), accomp: L(0) });
type N = [step: string, octave: number, quarters: number, tie?: 'start' | 'stop'];
const xml = (bars: N[][], shift: number) => `<score-partwise><part-list><score-part id="P1"><part-name>A</part-name></score-part></part-list><part id="P1">${bars.map((b, i) => `<measure number="${i + 1}">${i ? '' : '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes><sound tempo="60"/>'}${b.map(([s, o, d, t]) => `<note>${s === 'R' ? '<rest/>' : `<pitch><step>${s}</step><octave>${o + shift}</octave></pitch>`}<duration>${d}</duration>${t ? `<tie type="${t}"/>` : ''}</note>`).join('')}</measure>`).join('')}</part></score-partwise>`;
/** Câu thử: nốt rời, nốt ngân nối qua ô, hai nốt trùng không nối, khoảng nghỉ, đủ bảy tên nốt. */
const PHRASE: N[][] = [[['C', 4, 1], ['D', 4, 1], ['E', 4, 2, 'start']], [['E', 4, 2, 'stop'], ['G', 4, 1], ['G', 4, 1]], [['R', 0, 2], ['F', 4, 1], ['A', 4, 1]], [['B', 3, 2], ['C', 4, 2]]];
const SCALE: N[][] = [[['C', 4, 1], ['D', 4, 1], ['E', 4, 1], ['F', 4, 1]], [['G', 4, 1], ['A', 4, 1], ['B', 4, 2]]];
/** Đặt câu thử vào quãng tám mà cả câu nằm trong vùng đã đo của giọng. */
const shiftFor = (id: VoiceId, top: number) => (top > voiceOf(id).high ? -1 : 0);
function session(bars: N[][], shift: number) {
  const s = parseScore(xml(bars, shift));
  return new Session(s, { readingOnly: true, from: 0, to: bars.length - 1, mode: 'steady', loop: false, countBars: 1, recount: true, demoOnce: false, part: 0, staff: 0, voice: '', singStaff: 0, chordPick: 'high', nameBy: 'written', countMode: 'leadin', subdivide: false, modelInPlay: false, singInPlay: false, timbre: 'sustain' });
}
export const labXml = (id: VoiceId) => xml(PHRASE, shiftFor(id, 69));
/** Phòng thử giọng: cùng một câu ở 60 và 120, có một ô đếm và tiếng phách. */
export async function labClip(bpm: number, id: VoiceId): Promise<AudioBuffer> {
  const s = session(PHRASE, shiftFor(id, 69));
  return renderOffline([s.at(0)!, s.at(1)!], { scale: bpm / 60, voice: id, levels: levels(true) });
}
/** Nghe nhanh để so giọng: Đô Rê Mi Fa Sol La Si, không phách. */
export const previewClip = (id: VoiceId) => renderOffline([session(SCALE, shiftFor(id, 71)).at(1)!], { scale: 1.8, voice: id, levels: levels(false) });

export function VoiceLab({ pick, auto, onPick, onClose, onBack, out }: { pick: 'auto' | VoiceId; auto: VoiceId; onPick(v: 'auto' | VoiceId): void; onClose(): void; onBack(): void; out: boolean }) {
  const [clip, setClip] = useState<{ url: string; name: string } | null>(null);
  const [busy, setBusy] = useState<string>(''), [playing, setPlaying] = useState<VoiceId | null>(null), [err, setErr] = useState('');
  const [have, setHave] = useState<Set<VoiceId>>(new Set());
  const audio = useRef<HTMLAudioElement | null>(null), made = useRef(new Map<string, string>()), ask = useRef(0);
  const used = pick === 'auto' ? auto : pick;
  const refresh = () => void Promise.all(VOICES.map(async (v) => ((await hasOffline(v.url)) ? v.id : null))).then((l) => setHave(new Set(l.filter((x): x is VoiceId => !!x))));
  useEffect(() => { refresh(); const m = made.current; return () => { audio.current?.pause(); m.forEach((u) => URL.revokeObjectURL(u)); m.clear(); }; }, []);
  const url = async (key: string, make: () => Promise<AudioBuffer>) => { let u = made.current.get(key); if (!u) { u = URL.createObjectURL(toWav(await make())); made.current.set(key, u); } return u; };
  const hear = async (id: VoiceId) => {
    const my = ++ask.current; audio.current?.pause(); if (playing === id) { setPlaying(null); return; }
    setErr(''); setBusy(id); setPlaying(null);
    try { const u = await url(id, () => previewClip(id)); if (my !== ask.current) return; const a = (audio.current = new Audio(u)); a.onended = () => setPlaying((p) => (p === id ? null : p)); await a.play(); setPlaying(id); refresh(); }
    catch (e) { if (my === ask.current) setErr(`Chưa nghe được ${voiceOf(id).name}: ${e instanceof Error ? e.message : String(e)}.`); }
    if (my === ask.current) setBusy('');
  };
  const phrase = async (bpm: number) => {
    ask.current++; audio.current?.pause(); setPlaying(null); setErr(''); setBusy('cau');
    try { setClip({ url: await url(`${used}-${bpm}`, () => labClip(bpm, used)), name: `xuong-am-${used}-${bpm}.wav` }); } catch (e) { setErr(`Chưa dựng được câu thử: ${e instanceof Error ? e.message : String(e)}.`); }
    setBusy('');
  };
  return <Sheet title="Chọn giọng xướng âm" kind="full" out={out} onClose={onClose} onBack={onBack}>
    <p className="hint">Nghe thử rồi chọn giọng bạn thấy hợp. Giọng đã chọn dùng cho mọi bài.</p>
    <ul className="voices">
      <li className={pick === 'auto' ? 'on' : ''}><i className="tile"><Icon n="sing" /></i><div><b>Tự chọn theo bài</b><span>Nữ 1 hoặc Nam 1, tùy bài cao hay thấp. Bài này: {voiceOf(auto).name}</span></div><button type="button" className="use" aria-label="Chọn Tự chọn theo bài" aria-pressed={pick === 'auto'} onClick={() => onPick('auto')}>{pick === 'auto' ? <Icon n="check" /> : 'Chọn'}</button></li>
      {VOICES.map((v) => <li key={v.id} className={`${pick === v.id ? 'on' : ''} ${playing === v.id ? 'hear' : ''}`}>
        <button type="button" className="round" aria-label={`${playing === v.id ? 'Dừng' : 'Nghe'} ${v.name}`} disabled={busy === v.id} onClick={() => void hear(v.id)}>{busy === v.id ? <i className="spin" /> : <PlayIcon on={playing === v.id} />}</button>
        <div><b>{v.name}</b><span>{['katy', 'jennifer', 'chengu'].includes(v.id) ? '' : 'Tổng hợp · '}{v.about}</span><small>{v.core ? 'Có sẵn trong app' : have.has(v.id) ? 'Đã tải về máy' : `Tải khi nghe hoặc chọn, ${(v.bytes / 1e6).toLocaleString('vi', { maximumFractionDigits: 1 })} MB`}</small></div>
        <button type="button" className="use" aria-label={`Chọn ${v.name}`} aria-pressed={pick === v.id} onClick={() => onPick(v.id)}>{pick === v.id ? <Icon n="check" /> : 'Chọn'}</button></li>)}
    </ul>
    {err && <p className="alert" role="alert">{err}</p>}
    <Group title={`Nghe kỹ ${voiceOf(used).name}`} note="Một câu có nốt rời, nốt ngân qua ô, hai nốt trùng và khoảng nghỉ. Đổi tốc độ thì cao độ phải giữ nguyên.">
      <div className="row two">{[60, 120].map((b) => <button key={b} type="button" className="btn" disabled={busy === 'cau'} onClick={() => void phrase(b)}>Nghe ở {b}</button>)}</div>
      {clip && <div className="row col"><audio src={clip.url} controls autoPlay /><a href={clip.url} download={clip.name}>Tải tệp tiếng</a></div>}
    </Group>
    <p className="hint">Jennifer, Chengu và Katy dùng bản thu người thật đã xử lý. Họ hát “So” cho Sol. Âm Si ghép từ S và i của cùng người hát. Sáu giọng còn lại và tiếng đếm dùng Supertonic 3. <a href="./voices/NOTICE.txt" target="_blank" rel="noreferrer">Nguồn giọng và giấy phép</a></p>
  </Sheet>;
}
