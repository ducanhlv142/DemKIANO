import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { voiceOf, VOICES, type VoiceId } from '../audio/bank';
import type { Score } from '../model/types';
import type { Layer, PracticeConfig } from '../playback/session';
import { toWav } from '../audio/offline';
import { previewClip } from './VoiceLab';
import { NumberBox } from './App';
import { PROFILES, profileOf } from './profiles';
import { stageOf } from './stage/stages';
import { store, type GlobalPrefs, type SongPrefs } from './storage';

const LAYER_NAMES: [Layer, string][] = [['click', 'Tiếng phách'], ['count', 'Giọng đếm'], ['sing', 'Xướng âm'], ['model', 'Đàn mẫu phần tôi'], ['accomp', 'Bè đệm']];
const KEY_NAMES: [string, string][] = [['toggle', 'Phát / dừng'], ['toA', 'Về A'], ['slower', 'Chậm hơn'], ['faster', 'Nhanh hơn']];
interface Props {
  score: Score; prefs: SongPrefs; patch(f: (p: SongPrefs) => SongPrefs): void; setCfg(c: Partial<PracticeConfig>): void;
  global: GlobalPrefs; setGlobal: Dispatch<SetStateAction<GlobalPrefs>>; autoVoice: VoiceId; /** Giọng đang hát thật và quãng tám đang dùng */ sings: { voice: VoiceId; shift: number; outside: number; total: number; error: string | null }; playing: boolean; onLab(): void; onStage(): void;
  onClose(): void; onProfile(id: string): void; onPart(i: number): void; onClear(): void;
}
const Row = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => <label className="row"><span>{label}{hint && <small>{hint}</small>}</span>{children}</label>;
const Check = ({ label, on, set, hint }: { label: string; on: boolean; set(v: boolean): void; hint?: string }) => <label className="row check"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /></label>;
function Pick<T extends string | number>({ label, value, options, set, hint }: { label: string; value: T; options: [T, string][]; set(v: T): void; hint?: string }) {
  return <Row label={label} hint={hint}><select value={String(value)} onChange={(e) => set(options.find((o) => String(o[0]) === e.target.value)![0])}>{options.map(([v, n]) => <option key={String(v)} value={String(v)}>{n}</option>)}</select></Row>;
}
export function Settings({ score, prefs, patch, setCfg, global, setGlobal, autoVoice, sings, playing, onLab, onStage, onClose, onProfile, onPart, onClear }: Props) {
  const { cfg, levels } = prefs, part = score.parts[cfg.part]!, prof = profileOf(prefs.profile);
  const [ask, setAsk] = useState(false), [saved, setSaved] = useState<'' | 'xong' | 'tam'>('');
  // Đổi là áp dụng và ghi vào máy ngay; dòng này chỉ báo lại cho người dùng thấy
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setSaved(store.persistent ? 'xong' : 'tam'); }, [prefs, global]);
  const clip = useRef<HTMLAudioElement | null>(null), turn = useRef(0);
  const hush = () => { turn.current++; clip.current?.pause(); if (clip.current?.src) URL.revokeObjectURL(clip.current.src); clip.current = null; };
  useEffect(() => hush, []);
  /** Đang dừng thì hát thử vài nốt để nghe ra ngay giọng vừa chọn; đang phát thì bài tự chuyển giọng. */
  const pickVoice = (voicePick: 'auto' | VoiceId) => {
    setGlobal((g) => ({ ...g, voicePick })); hush(); if (playing) return;
    const me = turn.current, a = (clip.current = new Audio());
    void previewClip(voicePick === 'auto' ? autoVoice : voicePick).then((b) => { if (turn.current !== me) return; a.src = URL.createObjectURL(toWav(b)); return a.play(); }).catch(() => undefined);
  };
  const oct = Math.abs(sings.shift) / 12, where = sings.shift ? `${sings.shift < 0 ? 'thấp' : 'cao'} hơn bản nhạc ${oct === 1 ? 'một' : oct === 2 ? 'hai' : oct} quãng tám` : 'đúng quãng tám bản nhạc';
  const voices = cfg.staff ? part.voices[cfg.staff - 1] ?? [] : [];
  const byNo = (v: number) => Math.min(score.measures.length, Math.max(1, v)) - 1;
  const minor = score.warnings.filter((w) => !w.severe);
  return (
    <aside className="panel" aria-label="Tùy chỉnh">
      <header><h2>Tùy chỉnh</h2><button type="button" onClick={onClose}>Đóng</button></header>

      <h3>Đoạn tập và cách tập</h3>
      <div className="row"><span>Từ ô thứ … đến ô thứ …<small>Tính theo thứ tự trong bài, có {score.measures.length} ô, gồm trọn ô cuối</small></span><span className="pair">
        <NumberBox label="Ô đầu" value={cfg.from + 1} min={1} max={score.measures.length} onCommit={(v) => { const f = byNo(v); setCfg({ from: f, to: Math.max(f, cfg.to) }); }} />
        <NumberBox label="Ô cuối" value={cfg.to + 1} min={1} max={score.measures.length} onCommit={(v) => { const t = byNo(v); setCfg({ to: t, from: Math.min(t, cfg.from) }); }} /></span></div>
      <button type="button" className="wide ghost" onClick={() => setCfg({ from: 0, to: score.measures.length - 1 })}>Tập cả bài</button>
      <Pick label="Đếm lấy đà" value={cfg.countBars} options={[[0, 'Không đếm'], [1, '1 ô'], [2, '2 ô']]} set={(v) => setCfg({ countBars: v })} />
      <Check label="Đếm lại trước mỗi lượt" on={cfg.recount} set={(v) => setCfg({ recount: v })} />
      <Pick label="Giọng đếm một, hai…" value={cfg.countMode} options={[['leadin', 'Chỉ lúc lấy đà'], ['rests', 'Lấy đà và khi tôi nghỉ'], ['always', 'Suốt đoạn']]} set={(v) => setCfg({ countMode: v })} />
      <Check label="Gõ chia phách" on={cfg.subdivide} set={(v) => setCfg({ subdivide: v })} />
      {cfg.mode === 'echo' && <>
        <Pick label="Nghe mẫu" value={cfg.demoOnce ? 1 : 0} options={[[0, 'Trước mỗi lượt tập'], [1, 'Một lượt đầu, sau đó chỉ tập']]} set={(v) => setCfg({ demoOnce: v === 1 })} />
        <Check label="Vẫn nghe đàn mẫu trong lượt tập" on={cfg.modelInPlay} set={(v) => setCfg({ modelInPlay: v })} />
        <Check label="Vẫn hát tên nốt trong lượt tập" on={cfg.singInPlay} set={(v) => setCfg({ singInPlay: v })} />
      </>}

      <h3>Âm lượng từng lớp</h3>
      {LAYER_NAMES.map(([l, name]) => <div className="row mix" key={l}><span>{name}</span>
        <input type="range" min="0" max="1" step="0.05" aria-label={`Âm lượng ${name}`} value={levels[l].vol} onChange={(e) => { const vol = Number(e.target.value); patch((p) => ({ ...p, levels: { ...p.levels, [l]: { ...p.levels[l], vol } } })); }} />
        <button type="button" aria-pressed={!levels[l].mute} aria-label={`${levels[l].mute ? 'Bật' : 'Tắt'} ${name}`} onClick={() => patch((p) => ({ ...p, levels: { ...p.levels, [l]: { ...p.levels[l], mute: !p.levels[l].mute } } }))}>{levels[l].mute ? 'Tắt' : 'Bật'}</button></div>)}
      {!score.notes.some((n) => n.part !== cfg.part) && (part.staves < 2 || cfg.staff === 0) && <p className="hint">Tệp này không có bè đệm cho phần bạn tập. App không tự sáng tác hòa âm.</p>}

      <h3>Phần tôi tập</h3>
      <Pick label="Nhạc cụ" value={prefs.profile} options={PROFILES.map((p) => [p.id, p.name])} set={onProfile} hint={prof.note ?? 'Chỉ đặt sẵn cách nghe; mọi mục bên dưới vẫn đổi được'} />
      {prefs.profile === 'clarinet' && part.transpose === 0 && <p className="hint">Bè này không ghi chuyển âm trong tệp, nên app phát đúng cao độ viết trên khuông.</p>}
      <Pick label="Bè" value={cfg.part} options={score.parts.map((p) => [p.index, p.name])} set={onPart} />
      {part.staves > 1 && <Pick label="Khuông" value={cfg.staff} options={[[0, 'Tất cả khuông'], ...Array.from({ length: part.staves }, (_, i): [number, string] => [i + 1, part.staves === 2 ? ['Khuông trên', 'Khuông dưới'][i]! : `Khuông ${i + 1}`])]} set={(v) => setCfg({ staff: v, voice: '' })} hint="Khuông còn lại thành bè đệm" />}
      {voices.length > 1 && <Pick label="Bè trong khuông" value={cfg.voice} options={[['', 'Tất cả'], ...voices.map((v): [string, string] => [v, `Bè ${v}`])]} set={(v) => setCfg({ voice: v })} />}
      {score.parts.length > 1 && <Check label="Chỉ hiện khuông của bè này" on={prefs.soloView} set={(v) => patch((p) => ({ ...p, soloView: v }))} />}
      {!part.percussion && <>
        <Pick label="Âm đàn mẫu" value={cfg.timbre} options={[['sustain', 'Tổng hợp, ngân đều'], ['pluck', 'Tổng hợp, tắt dần'], ['reed', 'Tổng hợp, kiểu kèn dăm'], ['tranh', 'Tổng hợp, kiểu đàn tranh'], ['tyba', 'Tổng hợp, kiểu đàn tỳ bà']]} set={(v) => setCfg({ timbre: v })} hint="Âm tổng hợp đơn giản, không mô phỏng nhạc cụ thật" />
        <h3>Xướng âm (Đô cố định)</h3>
        <Pick label="Giọng" value={global.voicePick} options={[['auto', `Tự chọn (${voiceOf(autoVoice).name})`], ...VOICES.map((v): [VoiceId, string] => [v.id, v.name])]} set={pickVoice} hint="Dùng cho mọi bài, giọng đếm đổi theo" />
        <p className="hint" role="status" data-testid="sings">{sings.error ?? `Đang dùng ${voiceOf(sings.voice).name}, hát ${where}.${sings.outside ? ` ${sings.outside}/${sings.total} nốt ngoài tầm giọng, chỉ có tiếng đàn dẫn.` : ''}`}</p>
        <Pick label="Hát ở quãng tám" value={global.singOctave} options={[['vua', 'Vừa giọng, rõ lời'], ['goc', 'Đúng bản nhạc']]} set={(singOctave) => setGlobal((g) => ({ ...g, singOctave }))} hint="Đàn mẫu luôn đúng quãng tám bản nhạc" />
        <button type="button" className="wide ghost" onClick={onLab}>Nghe thử để so các giọng</button>
        {part.staves > 1 && cfg.staff === 0 && <Pick label="Hát theo khuông" value={cfg.singStaff} options={[[0, 'Mọi khuông'], [1, 'Khuông trên'], [2, 'Khuông dưới']]} set={(v) => setCfg({ singStaff: v })} />}
        <Pick label="Khi có hợp âm, hát" value={cfg.chordPick} options={[['high', 'Nốt cao nhất'], ['low', 'Nốt thấp nhất']]} set={(v) => setCfg({ chordPick: v })} hint="Đây là quy tắc chọn nốt, không phải phân tích giai điệu" />
        <Pick label="Gọi tên nốt theo" value={cfg.nameBy} options={[['written', 'Nốt viết trên khuông'], ['sounding', 'Âm vang thật']]} set={(v) => setCfg({ nameBy: v })} hint={part.transpose ? `Bè này chuyển âm ${part.transpose > 0 ? '+' : '−'}${Math.abs(part.transpose)} bán âm. Âm phát luôn là âm vang.` : 'Chỉ khác nhau với nhạc cụ chuyển âm'} />
        <p className="hint">Nốt thăng, giáng hát bằng tên gốc nhưng đúng cao độ; dấu ♯ ♭ hiện trên màn hình.</p>
      </>}

      <h3>Màn hình và phím</h3>
      <div className="row"><span>Sân khấu<small>{stageOf(global.stage).name}</small></span><button type="button" onClick={onStage}>Đổi sân khấu</button></div>
      <Pick label="Chuyển động nền" value={global.motion} options={[['day', 'Đầy đủ'], ['nhe', 'Nhẹ']]} set={(motion) => setGlobal((g) => ({ ...g, motion }))} hint="Chọn Nhẹ nếu máy yếu hoặc bạn thấy rối mắt; đèn phách vẫn chạy" />
      <Pick label="Cỡ khuông nhạc" value={prefs.zoom} options={[[0.75, 'Nhỏ'], [1, 'Vừa'], [1.3, 'Lớn'], [1.6, 'Rất lớn']]} set={(v) => patch((p) => ({ ...p, zoom: v }))} />
      <Check label="Giữ màn hình sáng khi tập" on={global.awake} set={(v) => setGlobal((g) => ({ ...g, awake: v }))} hint={'wakeLock' in navigator ? 'Chỉ trong lúc phát' : 'Trình duyệt này không hỗ trợ; hãy tăng thời gian tự khóa màn hình trong cài đặt máy'} />
      <Check label="Khóa cuộn tự động" on={global.scrollLock} set={(v) => setGlobal((g) => ({ ...g, scrollLock: v }))} />
      <Row label={`Bù hình với tiếng: ${global.offsetMs} ms`} hint="Tai nghe Bluetooth thường trễ 100–300 ms. Tăng số này tới khi đèn phách khớp tiếng. Độ trễ không thể bằng 0; tai nghe dây sát nhịp hơn.">
        <input type="range" min="-100" max="500" step="10" value={global.offsetMs} onChange={(e) => { const offsetMs = Number(e.target.value); setGlobal((g) => ({ ...g, offsetMs })); }} /></Row>
      {KEY_NAMES.map(([k, name]) => <div className="row" key={k}><span>{name}</span><button type="button" data-keycap onKeyDown={(e) => { if (e.code === 'Tab') return; e.preventDefault(); const code = e.code || e.key; setGlobal((g) => ({ ...g, keys: { ...Object.fromEntries(Object.entries(g.keys).map(([a, c]) => [a, c === code ? '' : c])), [k]: code } })); }}>{global.keys[k] || 'chưa gán'}</button></div>)}
      <p className="hint">Chạm vào ô phím rồi bấm phím mới, hoặc đạp pedal nếu pedal giả lập bàn phím.</p>

      <h3>Dữ liệu trên máy</h3>
      <p className="hint">{store.persistent ? 'Tùy chọn, đoạn tập và chỗ dừng được nhớ theo từng bài trên thiết bị này.' : 'Trình duyệt không cho lưu; tùy chọn chỉ giữ tới khi đóng trang.'}</p>
      {ask ? <div className="row"><span>Xóa mọi tùy chọn và mọi bài đã lưu?</span><span className="pair"><button type="button" onClick={() => { onClear(); setAsk(false); }}>Xóa</button><button type="button" onClick={() => setAsk(false)}>Thôi</button></span></div> : <button type="button" className="wide ghost" onClick={() => setAsk(true)}>Xóa dữ liệu đã lưu</button>}
      {minor.length > 0 && <><h3>Ghi chú về bản nhạc</h3><ul className="hint">{minor.map((w) => <li key={w.text + w.measure}>{w.measure === null ? '' : `Ô ${score.measures[w.measure]!.number}: `}{w.text}</li>)}</ul></>}
      <div className="apply"><span role="status">{saved === 'xong' ? 'Đã áp dụng và lưu.' : saved === 'tam' ? 'Đã áp dụng. Trình duyệt chặn lưu nên chỉ giữ tới khi đóng trang.' : 'Đổi mục nào có tác dụng ngay mục đó.'}</span><button type="button" className="go" onClick={onClose}>Lưu và đóng</button></div>
    </aside>
  );
}
