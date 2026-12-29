import { useEffect, useRef, useState } from 'react';
import { Icon } from '../icons';
import { drawRotated, FULL, type ScanPage } from './pages';

/** Xoay, chỉnh nghiêng và cắt một trang. */
export function PagePrep({ page, onChange, onRemove }: { page: ScanPage; onChange(p: Partial<ScanPage>): void; onRemove(): void }) {
  const box = useRef<HTMLDivElement>(null), view = useRef<HTMLCanvasElement>(null);
  const [tilt, setTilt] = useState(page.tilt);
  const { quarter, blob } = page;
  useEffect(() => {
    let dead = false;
    void drawRotated({ ...page, tilt }, 1400).then((c) => { const v = view.current; if (dead || !v) return; v.width = c.width; v.height = c.height; v.getContext('2d')!.drawImage(c, 0, 0); });
    return () => { dead = true; };
    // Vị trí cắt không cần vẽ lại ảnh
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob, quarter, tilt]);
  const { l, t, r, b } = page.crop, MIN = 0.08;
  const move = (h: string, x: number, y: number) => {
    const c = { ...page.crop };
    if (h.includes('l')) c.l = Math.min(Math.max(0, x), c.r - MIN); if (h.includes('r')) c.r = Math.max(Math.min(1, x), c.l + MIN);
    if (h.includes('t')) c.t = Math.min(Math.max(0, y), c.b - MIN); if (h.includes('b')) c.b = Math.max(Math.min(1, y), c.t + MIN);
    onChange({ crop: c });
  };
  const drag = (h: string) => (e: React.PointerEvent) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const q = box.current!.getBoundingClientRect(); move(h, (e.clientX - q.left) / q.width, (e.clientY - q.top) / q.height); };
  const key = (h: string) => (e: React.KeyboardEvent) => { const d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key]; if (!d) return; e.preventDefault(); move(h, (h.includes('l') ? l : r) + d[0]!, (h.includes('t') ? t : b) + d[1]!); };
  const pc = (x: number) => `${x * 100}%`;
  return <div className="prep">
    <div className="prepview"><div className="prepbox" ref={box}>
      <canvas ref={view} />
      <div className="cropshade" style={{ clipPath: `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${pc(l)} ${pc(t)},${pc(r)} ${pc(t)},${pc(r)} ${pc(b)},${pc(l)} ${pc(b)},${pc(l)} ${pc(t)})` }} />
      <div className="croprect" style={{ left: pc(l), top: pc(t), width: pc(r - l), height: pc(b - t) }} />
      {([['lt', l, t, 'Góc trên trái'], ['rt', r, t, 'Góc trên phải'], ['lb', l, b, 'Góc dưới trái'], ['rb', r, b, 'Góc dưới phải']] as const).map(([h, x, y, n]) =>
        <button key={h} type="button" className="handle" aria-label={`${n} vùng cắt`} style={{ left: pc(x), top: pc(y) }} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag(h)} onKeyDown={key(h)} />)}
    </div></div>
    <div className="preptools">
      <button type="button" onClick={() => onChange({ quarter: ((quarter + 3) % 4) as ScanPage['quarter'], crop: FULL })} className="round" aria-label="Xoay trái"><Icon n="rotl" /></button>
      <button type="button" onClick={() => onChange({ quarter: ((quarter + 1) % 4) as ScanPage['quarter'], crop: FULL })} className="round" aria-label="Xoay phải"><Icon n="rotr" /></button>
      <label><span>Chỉnh nghiêng<em>{tilt.toLocaleString('vi')}°</em></span><input type="range" style={{ '--v': `${(tilt + 10) * 5}%` } as React.CSSProperties} min="-10" max="10" step="0.1" value={tilt} onChange={(e) => setTilt(Number(e.target.value))} onPointerUp={() => onChange({ tilt })} onKeyUp={() => onChange({ tilt })} onBlur={() => onChange({ tilt })} /></label>
      <button type="button" className="round" aria-label="Bỏ cắt và chỉnh nghiêng" onClick={() => { setTilt(0); onChange({ crop: FULL, tilt: 0 }); }}><Icon n="undo" /></button>
      <button type="button" className="round" aria-label="Bỏ trang này" onClick={onRemove}><Icon n="trash" /></button>
    </div>
  </div>;
}
