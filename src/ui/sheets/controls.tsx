import { VOICES, type VoiceId } from '../../audio/bank';
import type { Session, Vocals } from '../../playback/session';
import type { CSSProperties } from 'react';
import { SPEED } from '../../config';
import type { Score } from '../../model/types';
import type { Layer, PracticeConfig } from '../../playback/session';
import { Icon, NoteGlyph, type IconName } from '../icons';
import { Check, Go, Group, Line, Pick, Seg, Slider, Stepper } from '../kit';
import type { SongPrefs } from '../storage';

type SetCfg = (c: Partial<PracticeConfig>) => void;

/** Đoạn tập: kéo hai đầu, bấm từng ô, hoặc chạm thẳng trên bản nhạc. */
export function RangeSheet({ score, cfg, setCfg, onTap }: { score: Score; cfg: PracticeConfig; setCfg: SetCfg; onTap(): void }) {
  const n = score.measures.length, { from, to } = cfg, no = (i: number) => score.measures[i]!.number;
  const a = (v: number) => setCfg({ from: v, to: Math.max(v, to) }), b = (v: number) => setCfg({ to: v, from: Math.min(v, from) });
  const shifted = score.measures.some((m, i) => m.number !== String(i + 1));
  return <>
    <p className="lead"><b>Ô {no(from)}–{no(to)}</b><span>{from === 0 && to === n - 1 ? `Cả bài, ${n} ô` : `${to - from + 1} trong ${n} ô`}</span></p>
    {n > 1 && <div className="dual" style={{ '--a': from / n, '--b': (to + 1) / n, '--n': n } as CSSProperties}><i /><b />
      <input type="range" aria-label="Kéo ô đầu" min={0} max={n} step={1} value={from} onChange={(e) => a(Math.min(n - 1, Number(e.target.value)))} />
      <input type="range" aria-label="Kéo ô cuối" min={0} max={n} step={1} value={to + 1} onChange={(e) => b(Math.max(0, Number(e.target.value) - 1))} /></div>}
    <div className="two">
      <div className="field"><span>Từ ô</span><Stepper label="Ô đầu" value={from + 1} min={1} max={n} set={(v) => a(v - 1)} less="Lùi ô đầu" more="Tiến ô đầu" /></div>
      <div className="field"><span>Đến ô</span><Stepper label="Ô cuối" value={to + 1} min={1} max={n} set={(v) => b(v - 1)} less="Lùi ô cuối" more="Tiến ô cuối" /></div>
    </div>
    {shifted && <p className="hint">Đếm theo thứ tự ô trong bài, nên có thể lệch với số in trên bản nhạc.</p>}
    <div className="two wide1"><button type="button" className="btn" onClick={onTap}><Icon n="tap" />Chạm trên bản nhạc</button><button type="button" className="btn" disabled={from === 0 && to === n - 1} onClick={() => setCfg({ from: 0, to: n - 1 })}>Tập cả bài</button></div>
  </>;
}

const PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
/** Tốc độ: số lớn ở giữa, thanh kéo và các mức hay dùng. `base`: số phách mỗi phút của bản nhạc. */
export function TempoSheet({ unit, base, scale, setScale }: { unit: string; base: number; scale: number; setScale(f: (x: number) => number): void }) {
  const bpm = Math.round(base * scale), lo = Math.ceil(base * SPEED.min), hi = Math.floor(base * SPEED.max);
  return <>
    <Stepper big label="Số phách mỗi phút" value={bpm} min={lo} max={hi} set={(v) => setScale(() => v / base)} less="Chậm hơn" more="Nhanh hơn"><i className="unit"><NoteGlyph unit={unit} /></i></Stepper>
    <p className="under">{Math.abs(scale - 1) < 0.005 ? '1x, đúng tốc độ bản nhạc' : `${+scale.toFixed(2)}x tốc độ bản nhạc`}</p>
    <Slider label="Kéo tốc độ" value={bpm} min={lo} max={hi} step={1} set={(v) => setScale(() => v / base)} />
    <div className="chipsrow four" role="group" aria-label="Mức tốc độ">{PRESETS.map((p) => <button key={p} type="button" aria-pressed={Math.abs(scale - p) < 0.005} onClick={() => setScale(() => p)}>{`${p}x`}</button>)}</div>
  </>;
}

/** Cách tập và cách đếm vào. */
export function ModeSheet({ cfg, setCfg }: { cfg: PracticeConfig; setCfg: SetCfg }) {
  const echo = cfg.mode === 'echo';
  return <>
    <div className="cards" role="group" aria-label="Chế độ tập">
      {([['steady', 'Dẫn nhịp', 'Giọng đọc đi cùng bạn suốt đoạn tập.', 'click'], ['echo', 'Mẫu rồi tập', 'Nghe đọc một lượt rồi tự đàn theo phách.', 'ear']] as const).map(([m, name, about, icon]) => <button key={m} type="button" aria-label={name} aria-pressed={cfg.mode === m} onClick={() => setCfg({ mode: m })}><Icon n={icon} /><b>{name}</b><span>{about}</span></button>)}
    </div>
    {echo && <Group title="Khi nghe mẫu rồi tập">
      <Check label="Chỉ nghe mẫu ở lượt đầu" on={cfg.demoOnce} set={(demoOnce) => setCfg({ demoOnce })} />
      <Check label="Vẫn hát tên nốt khi tới lượt tôi" on={cfg.singInPlay} set={(v) => setCfg({ singInPlay: v })} />
    </Group>}
    <Group title="Đếm vào nhịp">
      <Line label="Đếm lấy đà"><Seg label="Đếm lấy đà" value={cfg.countBars} options={[[0, 'Không'], [1, '1 ô'], [2, '2 ô']]} set={(countBars) => setCfg({ countBars })} /></Line>
      <Check label="Đếm lại trước mỗi lượt" on={cfg.recount} set={(recount) => setCfg({ recount })} />
      <Pick label="Giọng đếm một, hai" value={cfg.countMode} options={[['leadin', 'Lúc lấy đà'], ['return', 'Trước khi vào lại'], ['rests', 'Cả khi tôi nghỉ'], ['always', 'Suốt đoạn']]} set={(countMode) => setCfg({ countMode })} />
      <Check label="Gõ phách chia nhỏ" on={cfg.subdivide} set={(subdivide) => setCfg({ subdivide })} />
    </Group>
  </>;
}

const LAYERS: [Layer, string, IconName][] = [['sing', 'Xướng âm', 'sing'], ['click', 'Tiếng phách', 'click'], ['count', 'Giọng đếm', 'count']];
/** Bàn trộn: chạm biểu tượng để tắt bật, kéo để chỉnh to nhỏ. */
export function SoundSheet({ harmony, second, setSecond, prefs, patch, voice, rhythm, onLab }: { harmony: Session['vocals']; second: VoiceId; setSecond(v: VoiceId): void; prefs: SongPrefs; patch(f: (p: SongPrefs) => SongPrefs): void; voice: string; rhythm: boolean; onLab(): void }) {
  const { levels } = prefs;
  const put = (l: Layer, x: Partial<{ vol: number; mute: boolean }>) => patch((p) => ({ ...p, levels: { ...p.levels, [l]: { ...p.levels[l], ...x } } }));
  return <>
    {rhythm ? <p className="hint">Giọng đếm giữ phách. Tiếng gõ ngắn đánh dấu từng lần bạn cần vào.</p> : <Group title="Giọng hát" note={harmony.choices.length ? (prefs.cfg.mode === 'echo' && harmony.mode !== 'main' ? 'Bè phụ vẫn hát khi đến lượt bạn đàn.' : undefined) : 'Đoạn này không có bè phụ riêng. Hãy thử bài Hai khuông trò chuyện.'}>
      <div className="seg vocalModes" role="group" aria-label="Bè xướng âm">
        {([['main', 'Chỉ giọng chính'], ['backing', 'Chỉ giọng bè'], ['both', 'Cả hai']] as [Vocals, string][]).map(([mode, label]) =>
          <button type="button" key={mode} disabled={mode !== 'main' && !harmony.choices.length} aria-pressed={mode === harmony.mode}
            onClick={() => patch((p) => ({ ...p, cfg: { ...p.cfg, vocals: mode }, levels: { ...p.levels, sing: { mute: false, vol: p.levels.sing.vol || 0.8 } } }))}>{label}</button>)}
      </div>
      {harmony.lines.length > 1 && <Pick label="Dòng chính" value={harmony.lead} options={harmony.lines.map((x): [string,string]=>[x.key,x.label])} set={(key)=>{
        const n=harmony.lines.find((x)=>x.key===key)!.n;
        patch((p)=>({...p,cfg:{...p.cfg,part:n.part,staff:n.staff,voice:n.voice,singStaff:n.staff,backingLine:key===harmony.selected?harmony.lead:harmony.selected}}));
      }} />}
      <Go label="Giọng xướng âm chính" value={voice} onClick={onLab} />
      {harmony.mode !== 'main' && <>
        <Pick label="Giọng bè" value={second} options={VOICES.map((v): [VoiceId, string] => [v.id, v.name])} set={setSecond} />
        <Pick label="Bè trong bản nhạc" value={harmony.selected} options={harmony.choices.map((x): [string, string] => [x.key, x.label])} set={(backingLine) => patch((p) => ({ ...p, cfg: { ...p.cfg, backingLine } }))} />
      </>}
      {harmony.mode === 'both' && <div className="row col"><span className="ends">Độ lớn bè phụ<em>{Math.round((prefs.cfg.backingVolume ?? 0.42)*100)}%</em></span>
        <Slider label="Độ lớn bè phụ" value={prefs.cfg.backingVolume ?? 0.42} min={0.05} max={1} step={0.01} set={(backingVolume)=>patch((p)=>({...p,cfg:{...p.cfg,backingVolume}}))} /></div>}
    </Group>}
    <div className="mixer">{LAYERS.map(([l, caption, icon]) => { const name = rhythm && l==='sing' ? 'Tiết tấu' : caption; const { vol, mute } = levels[l]; return <div key={l} className={mute ? 'mix mute' : 'mix'}>
      <button type="button" className="round" aria-pressed={!mute} aria-label={`${mute ? 'Bật' : 'Tắt'} ${name}`} onClick={() => put(l, { mute: !mute })}><Icon n={icon} /></button>
      <div><span>{name}<em>{mute ? 'Đang tắt' : `${Math.round(vol * 100)}%`}</em></span><Slider label={`Âm lượng ${name}`} value={vol} min={0} max={1} step={0.05} set={(v) => put(l, { vol: v, mute: false })} /></div></div>; })}</div>

  </>;
}
