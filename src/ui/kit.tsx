import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon, type IconName } from './icons';

/** Ô số: gõ thoải mái, chỉ áp dụng khi rời ô hoặc nhấn Enter. */
export function NumberBox({ value, min, max, label, onCommit }: { value: number; min: number; max: number; label: string; onCommit(v: number): void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => { if (draft !== null) { const v = Number(draft); if (draft.trim() && Number.isFinite(v)) onCommit(Math.min(max, Math.max(min, v))); setDraft(null); } };
  return <input className="num" aria-label={label} inputMode="numeric" value={draft ?? String(value)} onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ''))} onFocus={(e) => e.target.select()} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.stopPropagation(); setDraft(null); } }} />;
}

/** Trừ, số, cộng. Số ở giữa gõ được. */
export function Stepper({ label, value, min, max, set, less, more, big = false, children }: { label: string; value: number; min: number; max: number; set(v: number): void; less: string; more: string; big?: boolean; children?: ReactNode }) {
  return <div className={big ? 'step big' : 'step'}>
    <button type="button" aria-label={less} disabled={value <= min} onClick={() => set(value - 1)}><Icon n="minus" /></button>
    <span className="stepv">{children}<NumberBox label={label} value={value} min={min} max={max} onCommit={set} /></span>
    <button type="button" aria-label={more} disabled={value >= max} onClick={() => set(value + 1)}><Icon n="plus" /></button>
  </div>;
}

/** Nhóm chọn một trong vài mục ngắn. */
export function Seg<T extends string | number>({ label, value, options, set }: { label: string; value: T; options: [T, string][]; set(v: T): void }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, n]) => <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => set(v)}>{n}</button>)}</div>;
}

export const Row = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => <label className="row"><span>{label}{hint && <small>{hint}</small>}</span>{children}</label>;
/** Hàng có nhóm nút bên trong thì không bọc bằng label, kẻo chạm vào chữ là bấm nhầm nút đầu. */
export const Line = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => <div className="row"><span>{label}{hint && <small>{hint}</small>}</span>{children}</div>;
export const Check = ({ label, on, set, hint }: { label: string; on: boolean; set(v: boolean): void; hint?: string }) => <label className="row check"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /></label>;
export function Pick<T extends string | number>({ label, value, options, set, hint }: { label: string; value: T; options: [T, string][]; set(v: T): void; hint?: string }) {
  return <label className="row"><span>{label}{hint && <small>{hint}</small>}</span><span className="sel"><select value={String(value)} onChange={(e) => set(options.find((o) => String(o[0]) === e.target.value)![0])}>{options.map(([v, n]) => <option key={String(v)} value={String(v)}>{n}</option>)}</select><Icon n="down" /></span></label>;
}
/** Hàng dẫn sang bảng khác. */
export const Go = ({ label, value, onClick, icon }: { label: string; value?: string; onClick(): void; icon?: IconName }) => <button type="button" className="row go-row" onClick={onClick}>{icon && <Icon n={icon} />}<span>{label}</span>{value && <em>{value}</em>}<Icon n="next" /></button>;
export const Group = ({ title, children, note }: { title?: string; children: ReactNode; note?: ReactNode }) => <section className="grp">{title && <h3>{title}</h3>}<div className="card">{children}</div>{note && <p className="hint">{note}</p>}</section>;

/** Thanh trượt có phần đã kéo tô màu. */
export function Slider({ label, value, min, max, step, set }: { label: string; value: number; min: number; max: number; step: number; set(v: number): void }) {
  return <input type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ '--v': `${((value - min) / (max - min || 1)) * 100}%` } as CSSProperties} onChange={(e) => set(Number(e.target.value))} />;
}

/**
 * Bảng dùng chung. `dock`: bảng nhỏ mọc lên ngay trên thanh điều khiển, vẫn bấm Phát được.
 * `full`: bảng lớn; điện thoại trượt từ dưới lên, màn hình rộng nằm bên phải.
 * Kéo phần đầu xuống để đóng.
 */
export function Sheet({ title, kind, onClose, onBack, out, children, foot, done = 'Xong', at }: { title: string; kind: 'dock' | 'full'; onClose(): void; onBack?: () => void; /** Đang chạy hoạt ảnh đóng */ out: boolean; children: ReactNode; foot?: ReactNode; done?: string | null; /** Tâm của nút đã mở bảng, để bảng nhỏ đứng ngay trên nút đó */ at?: number }) {
  const box = useRef<HTMLElement>(null), from = useRef<{ y: number; t: number } | null>(null);
  useEffect(() => {
    const old = document.activeElement as HTMLElement | null; box.current?.focus({ preventScroll: true });
    return () => { if (old?.isConnected && (!document.activeElement || document.activeElement === document.body)) old.focus({ preventScroll: true }); };
  }, []);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [title]);
  const slide = (y: number | null) => { const e = box.current!; e.style.transition = y === null ? '' : 'none'; e.style.translate = y === null ? '' : `0 ${Math.max(0, y)}px`; };
  const drag = {
    onPointerDown: (e: React.PointerEvent) => { if ((e.target as Element).closest('button')) return; from.current = { y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => { if (from.current) slide(e.clientY - from.current.y); },
    onPointerUp: (e: React.PointerEvent) => { const f = from.current; from.current = null; if (!f) return; const d = e.clientY - f.y; if (d > 110 || (d > 24 && d / Math.max(1, e.timeStamp - f.t) > 0.5)) onClose(); else slide(null); },
    onPointerCancel: () => { from.current = null; slide(null); },
  };
  return <aside ref={box} tabIndex={-1} role="dialog" aria-label={title} className={`sheet ${kind === 'dock' ? 'low' : 'full'}${out ? ' out' : ''}`} inert={out} style={at === undefined ? undefined : ({ '--at': `${at}px` } as CSSProperties)}>
    <header {...drag}><i className="grab" aria-hidden="true" />{onBack && <button type="button" className="round" aria-label="Quay lại" onClick={onBack}><Icon n="back" /></button>}<h2>{title}</h2>{done && <button type="button" className="done" onClick={onClose}>{done}</button>}</header>
    <div className="sbody" ref={body} key={title}>{children}</div>{foot}
  </aside>;
}
