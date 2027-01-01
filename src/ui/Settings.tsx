import { Strings } from './Instrument';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { voiceOf, VOICES, type VoiceId } from '../audio/bank';
import type { Score } from '../model/types';
import type { PracticeConfig } from '../playback/session';
import { toWav } from '../audio/offline';
import { previewClip } from './VoiceLab';
import { Check, Go, Group, Line, Pick, Seg, Sheet, Slider } from './kit';
import { Icon } from './icons';
import { PROFILES, profileOf } from './profiles';
import { stageOf } from './stage/stages';
import { store, type GlobalPrefs, type SongPrefs } from './storage';

const KEY_NAMES: [string, string][] = [['toggle', 'Phát / dừng'], ['toA', 'Về A'], ['slower', 'Chậm hơn'], ['faster', 'Nhanh hơn']];
interface Props {
  score: Score; prefs: SongPrefs; patch(f: (p: SongPrefs) => SongPrefs): void; setCfg(c: Partial<PracticeConfig>): void;
  global: GlobalPrefs; setGlobal: Dispatch<SetStateAction<GlobalPrefs>>; autoVoice: VoiceId; /** Giọng đang hát thật và quãng tám đang dùng */ sings: { voice: VoiceId; shift: number; outside: number; total: number; error: string | null }; playing: boolean; out: boolean; tab: Tab; onTab(t: Tab): void; onLab(): void; onStage(): void; onHelp(): void;
  onClose(): void; onProfile(id: string): void; onPart(i: number): void; onClear(): void;
}
const TABS = [['phan', 'Phần tập'], ['xuong', 'Xướng âm'], ['hinh', 'Hiển thị'], ['may', 'Thiết bị']] as const;
export type Tab = (typeof TABS)[number][0];
/** Tên phím dễ đọc hơn mã của trình duyệt */
const keyName = (c: string) => ({ Space: 'Phím cách', Minus: '−', Equal: '=', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', PageUp: 'Page Up', PageDown: 'Page Down' })[c] ?? c.replace(/^(Key|Digit)/, '');
export function Settings({ score, prefs, patch, setCfg, global, setGlobal, autoVoice, sings, playing, out, tab, onTab, onLab, onStage, onHelp, onClose, onProfile, onPart, onClear }: Props) {
  const { cfg } = prefs, part = score.parts[cfg.part]!, prof = profileOf(prefs.profile);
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
  const voices = cfg.staff || part.staves === 1 ? part.voices[(cfg.staff || 1) - 1] ?? [] : [];
  const minor = score.warnings.filter((w) => !w.severe);
  return (
    <Sheet title="Tùy chỉnh" kind="full" out={out} onClose={onClose} done={null}
      foot={<div className="apply"><span role="status">{saved === 'xong' ? 'Đã áp dụng và lưu.' : saved === 'tam' ? 'Đã áp dụng. Trình duyệt chặn lưu nên chỉ giữ tới khi đóng trang.' : 'Đổi mục nào có tác dụng ngay mục đó.'}</span><button type="button" className="btn gold" onClick={onClose}>Lưu và đóng</button></div>}>
      <div className="tabs"><Seg label="Nhóm tùy chỉnh" value={tab} options={TABS.map(([v, n]): [Tab, string] => [v, n])} set={onTab} /></div>

      {tab === 'phan' && <>
        <Group title="Bạn chơi gì" note={prof.note ?? 'Lựa chọn này cũng áp dụng cho bài mở tiếp theo. Để tự nhận theo tệp, chọn Theo bản nhạc ở màn hình đầu.'}>
          <Pick label="Nhạc cụ" value={prefs.profile} options={PROFILES.map((p) => [p.id, p.name])} set={onProfile} />
          {prefs.profile === 'tranh' && <Strings value={global.strings} change={(strings) => setGlobal((g) => ({ ...g, strings }))} />}
          <Pick label="Bè" value={cfg.part} options={score.parts.map((p) => [p.index, p.name])} set={onPart} />
          {part.staves > 1 && <Pick label="Khuông" value={cfg.staff} options={[[0, 'Tất cả khuông'], ...Array.from({ length: part.staves }, (_, i): [number, string] => [i + 1, part.staves === 2 ? ['Khuông trên', 'Khuông dưới'][i]! : `Khuông ${i + 1}`])]} set={(v) => setCfg({ staff: v, voice: '' })} hint="Khuông còn lại thành bè đệm" />}
          {voices.length > 1 && <Pick label="Bè trong khuông" value={cfg.voice} options={[['', 'Tất cả'], ...voices.map((v): [string, string] => [v, `Bè ${v}`])]} set={(v) => setCfg({ voice: v })} />}
          {score.parts.length > 1 && <Check label="Chỉ hiện khuông của bè này" on={prefs.soloView} set={(v) => patch((p) => ({ ...p, soloView: v }))} />}
        </Group>
        {prefs.profile === 'clarinet' && part.transpose === 0 && <p className="hint">Bè này không ghi chuyển âm trong tệp, nên app phát đúng cao độ viết trên khuông.</p>}
        {!part.percussion && <Group title="Tiếng đàn mẫu" note="Âm tổng hợp đơn giản, không mô phỏng nhạc cụ thật.">
          {prefs.profile !== 'trong' && <Check label="Chỉ đàn giai điệu chính" on={!!cfg.melodyOnly} set={(melodyOnly) => setCfg({ melodyOnly })} hint="Đàn theo một dòng xướng âm, tắt nhạc cụ đệm. Bản gốc và lựa chọn giọng hát được giữ nguyên." />}
          <Pick label="Âm đàn mẫu" value={cfg.timbre} options={[['sustain', 'Ngân đều'], ['pluck', 'Tắt dần'], ['reed', 'Kiểu kèn dăm'], ['tranh', 'Kiểu đàn tranh'], ['tyba', 'Kiểu đàn tỳ bà'], ['guitar','Guitar'], ['uke','Ukulele'], ['bass','Bass'], ['nguyet','Đàn nguyệt'], ['violin','Violin'], ['flute','Sáo'], ['sax','Saxophone'], ['bau','Đàn bầu'], ['nhi','Đàn nhị']]} set={(v) => setCfg({ timbre: v })} />
        </Group>}
        {minor.length > 0 && <Group title="Ghi chú về bản nhạc"><ul className="hint inset">{minor.map((w) => <li key={w.text + w.measure}>{w.measure === null ? '' : `Ô ${score.measures[w.measure]!.number}: `}{w.text}</li>)}</ul></Group>}
      </>}

      {tab === 'xuong' && (part.percussion ? <p className="empty">Bè này là bộ gõ nên không có tên nốt để hát.</p> : <>
        <Group title="Giọng hát">
          <Pick label="Giọng" value={global.voicePick} options={[['auto', `Tự chọn (${voiceOf(autoVoice).name})`], ...VOICES.map((v): [VoiceId, string] => [v.id, v.name])]} set={pickVoice} hint="Dùng cho mọi bài, giọng đếm đổi theo" />
          <Go label="Nghe thử để so các giọng" onClick={onLab} />
        </Group>
        <p className="hint" role="status" data-testid="sings">{sings.error ?? `Đang dùng ${voiceOf(sings.voice).name}, hát ${where}.${sings.outside ? ` ${sings.outside}/${sings.total} nốt ngoài tầm giọng, chỉ có tiếng đàn dẫn.` : ''}`}</p>
        <Group title="Cách đọc nốt" note={global.names === 'so' ? 'Màn hình hiện 1 2 3 4 5 6 7 theo giọng của bài. Giọng hát đọc 1 là Đồ, 2 là Rê, 3 là Mi, như cách xướng nhạc số.' : 'Nốt thăng, giáng hát bằng tên gốc nhưng đúng cao độ; dấu ♯ ♭ hiện trên màn hình.'}>
          <Line label="Đọc theo"><Seg label="Đọc theo" value={global.names} options={[['doremi', 'Đồ Rê Mi'], ['so', 'Số 1 2 3']]} set={(names) => setGlobal((g) => ({ ...g, names }))} /></Line>
        </Group>
        <Group title="Hát nốt nào">
          <Pick label="Hát ở quãng tám" value={global.singOctave} options={[['vua', 'Vừa giọng, rõ lời'], ['goc', 'Đúng bản nhạc']]} set={(singOctave) => setGlobal((g) => ({ ...g, singOctave }))} hint="Đàn mẫu luôn đúng quãng tám bản nhạc" />
          {part.staves > 1 && cfg.staff === 0 && <Pick label="Hát theo khuông" value={cfg.singStaff} options={[[0, 'Mọi khuông'], [1, 'Khuông trên'], [2, 'Khuông dưới']]} set={(v) => setCfg({ singStaff: v })} />}
          <Pick label="Khi có hợp âm, hát" value={cfg.chordPick} options={[['high', 'Nốt cao nhất'], ['low', 'Nốt thấp nhất']]} set={(v) => setCfg({ chordPick: v })} />
          {global.names === 'doremi' && cfg.nameBy !== 'number' && <Pick label="Gọi tên nốt theo" value={cfg.nameBy} options={[['written', 'Nốt viết trên khuông'], ['sounding', 'Âm vang thật']]} set={(v) => setCfg({ nameBy: v })} hint={part.transpose ? `Bè này chuyển âm ${part.transpose > 0 ? '+' : '−'}${Math.abs(part.transpose)} bán âm` : 'Chỉ khác nhau với nhạc cụ chuyển âm'} />}
        </Group>
      </>)}

      {tab === 'hinh' && <>
        <Group title="Sân khấu"><Go icon="curtain" label="Đổi sân khấu" value={stageOf(global.stage).name} onClick={onStage} />
          <Line label="Chuyển động nền" hint="Chọn Nhẹ nếu máy yếu hoặc thấy rối mắt"><Seg label="Chuyển động nền" value={global.motion} options={[['day', 'Đầy đủ'], ['nhe', 'Nhẹ']]} set={(motion) => setGlobal((g) => ({ ...g, motion }))} /></Line></Group>
        <Group title="Bản nhạc"><div className="row col"><span>Cỡ khuông nhạc</span><Seg label="Cỡ khuông nhạc" value={prefs.zoom} options={[[0.75, 'Nhỏ'], [1, 'Vừa'], [1.3, 'Lớn'], [1.6, 'Rất lớn']]} set={(v) => patch((p) => ({ ...p, zoom: v }))} /></div>
          <Check label="Tự cuộn theo nhạc" on={!global.scrollLock} set={(v) => setGlobal((g) => ({ ...g, scrollLock: !v }))} />
          <Check label="Giữ màn hình sáng khi tập" on={global.awake} set={(v) => setGlobal((g) => ({ ...g, awake: v }))} hint={'wakeLock' in navigator ? undefined : 'Trình duyệt này không hỗ trợ; hãy tăng thời gian tự khóa màn hình trong cài đặt máy'} /></Group>
      </>}

      {tab === 'may' && <>
        <Group title="Tai nghe Bluetooth" note="Bluetooth thường trễ 100–300 ms. Tăng số này tới khi đèn phách khớp tiếng. Tai nghe dây luôn sát nhịp hơn."><div className="row col"><span className="ends">Bù hình với tiếng<em>{global.offsetMs} ms</em></span><Slider label="Bù hình với tiếng" value={global.offsetMs} min={-100} max={500} step={10} set={(offsetMs) => setGlobal((g) => ({ ...g, offsetMs }))} /></div></Group>
        <Group title="Bàn phím và pedal" note="Chạm vào ô phím rồi bấm phím mới, hoặc đạp pedal nếu pedal giả lập bàn phím.">
          {KEY_NAMES.map(([k, name]) => <div className="row" key={k}><span>{name}</span><button type="button" className="keycap" aria-label={`Phím ${name}: ${keyName(global.keys[k] ?? '') || 'chưa gán'}`} data-keycap onKeyDown={(e) => { if (e.code === 'Tab') return; e.preventDefault(); const code = e.code || e.key; setGlobal((g) => ({ ...g, keys: { ...Object.fromEntries(Object.entries(g.keys).map(([a, c]) => [a, c === code ? '' : c])), [k]: code } })); }}>{keyName(global.keys[k] ?? '') || 'chưa gán'}</button></div>)}
        </Group>
        <Group title="Dữ liệu và trợ giúp" note={store.persistent ? 'Tùy chọn, đoạn tập và chỗ dừng được nhớ theo từng bài trên thiết bị này.' : 'Trình duyệt không cho lưu; tùy chọn chỉ giữ tới khi đóng trang.'}>
          <Go icon="help" label="Trợ giúp và thêm vào màn hình chính" onClick={onHelp} />
          {ask ? <div className="row"><span>Xóa mọi tùy chọn và mọi bài đã lưu?</span><span className="pair"><button type="button" className="btn small bad" onClick={() => { onClear(); setAsk(false); }}>Xóa</button><button type="button" className="btn small" onClick={() => setAsk(false)}>Thôi</button></span></div> : <button type="button" className="row go-row" onClick={() => setAsk(true)}><Icon n="trash" /><span>Xóa dữ liệu đã lưu</span></button>}
        </Group>
      </>}
    </Sheet>
  );
}
