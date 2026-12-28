import { useEffect, useRef, useState } from 'react';
import { renderOffline, toWav } from '../audio/offline';
import type { Levels } from '../audio/mixer';
import { parseScore } from '../importer/parseScore';
import { Session } from '../playback/session';
import { SAMPLES } from './samples';

const L = (v: number) => ({ vol: v, mute: v === 0 });
const levels: Levels = { click: L(0.5), count: L(0.85), sing: L(0.9), model: L(0), accomp: L(0) };
/** Phòng thử giọng: cùng một câu ở 60 và 120, nghe và tải WAV. */
export async function labClip(bpm: number, voice: 'nu' | 'nam', withClick = true): Promise<AudioBuffer> {
  const score = parseScore(SAMPLES.find((s) => s.id === 'kiem-tra-nhip')!.xml);
  const s = new Session(score, { from: 0, to: 3, mode: 'steady', loop: false, countBars: 1, recount: true, demoOnce: false, part: 0, staff: 0, voice: '', singStaff: 0, chordPick: 'high', nameBy: 'written', countMode: 'leadin', subdivide: false, modelInPlay: false, singInPlay: false, timbre: 'sustain' });
  return renderOffline([s.at(0)!, s.at(1)!], { scale: bpm / 60, voice, levels: withClick ? levels : { ...levels, click: L(0), count: L(0) } });
}
export function VoiceLab({ onClose }: { onClose(): void }) {
  const [voice, setVoice] = useState<'nu' | 'nam'>('nu');
  const [clip, setClip] = useState<{ url: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const url = useRef<string | null>(null);
  useEffect(() => () => { if (url.current) URL.revokeObjectURL(url.current); }, []);
  const make = async (bpm: number) => {
    setBusy(true); setErr('');
    try { const b = toWav(await labClip(bpm, voice)); if (url.current) URL.revokeObjectURL(url.current); url.current = URL.createObjectURL(b); setClip({ url: url.current, name: `xuong-am-${voice}-${bpm}.wav` }); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  };
  return <aside className="panel" aria-label="Thử giọng xướng âm">
    <header><h2>Thử giọng xướng âm</h2><button type="button" onClick={onClose}>Đóng</button></header>
    <p className="hint">Cùng một câu “Đô Rê Mi Fa, nghỉ hai ô, Sol La Sol”. Cao độ phải giữ nguyên khi đổi tốc độ, chỉ trường độ thay đổi.</p>
    <div className="seg"><button type="button" aria-pressed={voice === 'nu'} onClick={() => setVoice('nu')}>Giọng nữ</button><button type="button" aria-pressed={voice === 'nam'} onClick={() => setVoice('nam')}>Giọng nam</button></div>
    <div className="pair">{[60, 120].map((b) => <button key={b} type="button" className="wide" disabled={busy} onClick={() => void make(b)}>Nghe ở {b}</button>)}</div>
    {clip && <><audio src={clip.url} controls autoPlay /><a href={clip.url} download={clip.name}>Tải {clip.name}</a></>}
    {err && <p role="alert">{err}</p>}
    <p className="hint">Giọng tổng hợp bằng máy (Supertonic 3), tách phụ âm, nguyên âm ngân và âm cuối rồi dựng lại ở từng cao độ.</p>
  </aside>;
}
