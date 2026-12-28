import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Score } from '../model/types';
import { Icon, NoteGlyph, PlayIcon } from './icons';

export type DockPanel = 'range' | 'tempo' | 'mode' | 'sound';
interface Props {
  score: Score; from: number; to: number; loop: boolean; /** Chữ cho người đọc: phát, dừng hay tiếp tục */ play: 'Phát' | 'Tạm dừng' | 'Tiếp tục'; hidden: boolean;
  open: DockPanel | null; keys: Record<DockPanel, string>; /** Đơn vị phách, vẽ trước số tốc độ */ unit: string;
  onToggle(): void; onStart(): void; onLoop(): void; onSeek(measure: number): void; onOpen(p: DockPanel, at: number): void; children: ReactNode;
}
const NAMES: Record<DockPanel, string> = { range: 'Đoạn', tempo: 'Tốc độ', mode: 'Cách tập', sound: 'Âm thanh' };

/** Thanh điều khiển: hàng trên là chỗ đang chơi, hàng dưới là nút Phát và bốn mục. Mọi thứ khác nằm trong bảng của từng mục. */
export function Dock({ score, from, to, loop, play, hidden, open, keys, unit, onToggle, onStart, onLoop, onSeek, onOpen, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const key = (p: DockPanel) => <button type="button" className="key" data-testid={p} aria-expanded={open === p} aria-label={`${NAMES[p]}: ${keys[p]}`}
    onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); onOpen(p, b.left + b.width / 2 - box.current!.getBoundingClientRect().left); }}><b>{p === 'tempo' && <NoteGlyph unit={unit} />}{keys[p]}</b><span>{NAMES[p]}</span></button>;
  return <div className="dockwrap" ref={box} inert={hidden}>
    {children}
    <footer className="dock">
      <button type="button" className="round flat restart" aria-label="Về đầu đoạn A" onClick={onStart}><Icon n="start" /></button>
      <Track score={score} from={from} to={to} onSeek={onSeek} />
      <button type="button" className="round flat again" aria-label="Lặp" aria-pressed={loop} onClick={onLoop}><Icon n="loop" /></button>
      {key('range')}{key('tempo')}
      <button type="button" className="play" aria-label={play} onClick={onToggle}><PlayIcon on={play === 'Tạm dừng'} /></button>
      {key('mode')}{key('sound')}
    </footer>
  </div>;
}

/** Vạch tiến độ. Painter đặt --x mỗi khung hình; khi người dùng kéo thì vạch theo tay và chỉ nhảy tới ô lúc thả ra. */
function Track({ score, from, to, onSeek }: { score: Score; from: number; to: number; onSeek(m: number): void }) {
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), n = to - from + 1;
  const [tip, setTip] = useState<number | null>(null), latest = useRef(onSeek);
  useEffect(() => { latest.current = onSeek; });
  useEffect(() => {
    // Sự kiện change gốc chỉ tới một lần khi thả tay hoặc bấm phím, khác với onChange của React
    const i = input.current!, done = () => { delete box.current!.dataset.drag; setTip(null); latest.current(Math.min(to, Number(i.value))); };
    i.addEventListener('change', done); return () => i.removeEventListener('change', done);
  }, [to]);
  const no = (i: number) => score.measures[Math.min(to, i)]!.number;
  return <div className="track" ref={box} data-h="track">
    <span className="pos" data-h="bar" />
    <span className="rail" style={{ backgroundSize: n <= 32 ? `${100 / n}% 100%` : '0 0' }}><i /><u /></span>
    <input ref={input} type="range" aria-label="Vị trí trong đoạn" min={from} max={to + 1} step={1} defaultValue={from}
      onInput={(e) => { const v = Math.min(to, Number(e.currentTarget.value)); box.current!.dataset.drag = ''; box.current!.style.setProperty('--x', String((v - from) / n)); setTip(v); }}
      onBlur={() => { if (box.current) delete box.current.dataset.drag; setTip(null); }} />
    {tip !== null && <em className="tip">Ô {no(tip)}</em>}
    <span className="end">{no(to)}</span>
  </div>;
}
