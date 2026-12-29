/** Bộ biểu tượng nét mảnh dùng chung, cùng cỡ nét và cùng lưới 24. */
const PATHS = {
  back: 'M14.5 5.5 8 12l6.5 6.5', next: 'M9.5 5.5 16 12l-6.5 6.5', down: 'm6 9.5 6 6 6-6', close: 'm6.5 6.5 11 11m0-11-11 11', check: 'm5 12.5 4.5 4.5L19 7.5', plus: 'M12 5.5v13M5.5 12h13', minus: 'M5.5 12h13',
  start: 'M7 6v12M18 6.2v11.6L10 12z', loop: 'M5 11.5V10a3 3 0 0 1 3-3h10.5M16 4.5 18.5 7 16 9.5M19 12.5V14a3 3 0 0 1-3 3H5.5M8 19.5 5.5 17 8 14.5',
  sliders: 'M4 7.5h8.5m4.5 0H20M4 16.5h3m4.5 0H20M14.75 5.25a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5ZM9.25 14.25a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5Z',
  photo: 'M4.5 8A1.5 1.5 0 0 1 6 6.5h2l1.3-2h5.4l1.3 2h2A1.5 1.5 0 0 1 19.5 8v9.5A1.5 1.5 0 0 1 18 19H6a1.5 1.5 0 0 1-1.5-1.5ZM12 9.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z',
  file: 'M7 3.5h6.5L18 8v11a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5ZM13.5 3.5V8H18', trash: 'M5 7h14M10 7V4.5h4V7m-7.5 0 .8 12.5h9.4L17.5 7M10.3 10.5v5.5m3.4-5.5v5.5',
  curtain: 'M4 4.5h16M5.5 4.5c0 6-.2 10-1 15h4.2c0-4.5 2.3-8.5 3.3-15m6.5 0c0 6 .2 10 1 15h-4.2c0-4.5-2.3-8.5-3.3-15', help: 'M12 3.75a8.25 8.25 0 1 0 0 16.5 8.25 8.25 0 0 0 0-16.5ZM9.7 9.8a2.35 2.35 0 1 1 3.5 2.05c-.8.45-1.2.9-1.2 1.75M12 16.6v.05',
  sing: 'M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3ZM5.75 11.5a6.25 6.25 0 0 0 12.5 0M12 17.75v2.75', click: 'M9 4h6l3.5 16h-13ZM7 14.5h10M12 14.5l5.5-8', count: 'M3.5 9 5.5 7.7V16.5M9 10a2 2 0 1 1 3.6 1.2L9 16.5h4M16.2 8h4l-2.3 3a2.7 2.7 0 1 1-2 4.5',
  model: 'M4 5.5h16v13H4ZM9.3 5.5v13m5.4-13v13M7.8 5.5v7h3v-7m2.4 0v7h3v-7', accomp: 'M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  pencil: 'm5 19 .8-3.8L15.5 5.5l3 3-9.7 9.7ZM13.5 7.5l3 3', tap: 'M9.5 12.5V6a1.5 1.5 0 0 1 3 0v5l4.7 1.2a2 2 0 0 1 1.5 2.3l-.7 3.5a2.5 2.5 0 0 1-2.5 2H12a3 3 0 0 1-2.4-1.2L6 14.5a1.4 1.4 0 0 1 2-1.9Z',
  rotl: 'M5 5v4.5h4.5M5.5 9.5A7.5 7.5 0 1 1 4.5 13.5', rotr: 'M19 5v4.5h-4.5M18.5 9.5a7.5 7.5 0 1 0 1 4', undo: 'M8.5 5 4.5 9l4 4M4.5 9H14a5 5 0 0 1 0 10H9', ear: 'M4.5 10v4H8l4.5 4V6L8 10ZM16 9.5a3.5 3.5 0 0 1 0 5M18.3 7a7 7 0 0 1 0 10',
} as const;
export type IconName = keyof typeof PATHS;
export function Icon({ n }: { n: IconName }) { return <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>; }
/** Hình nốt của đơn vị phách. Vẽ tay vì nhiều điện thoại không có sẵn chữ nốt nhạc. */
export function NoteGlyph({ unit }: { unit: string }) {
  const whole = unit === '𝅝', half = unit === '𝅗𝅥', dot = unit.endsWith('.'), tail = unit === '♪';
  return <svg className="glyph" viewBox={`0 0 ${dot || tail ? 17 : 12} 22`} aria-hidden="true"><ellipse cx="5.5" cy="18" rx="4.3" ry="2.9" transform="rotate(-20 5.5 18)" fill={whole || half ? 'none' : undefined} />{!whole && <path d="M9.5 17V2" fill="none" />}{tail && <path d="M9.5 2c.5 4 5 4.5 4.5 9.5" fill="none" />}{dot && <circle cx="14" cy="18" r="1.2" />}</svg>;
}
/** Hai hình của nút phát, tô đặc. */
export function PlayIcon({ on }: { on: boolean }) { return <svg className="ic solid" viewBox="0 0 24 24" aria-hidden="true"><path d={on ? 'M7.5 5.5h2.8a.7.7 0 0 1 .7.7v11.6a.7.7 0 0 1-.7.7H7.5a.7.7 0 0 1-.7-.7V6.2a.7.7 0 0 1 .7-.7ZM13.7 5.5h2.8a.7.7 0 0 1 .7.7v11.6a.7.7 0 0 1-.7.7h-2.8a.7.7 0 0 1-.7-.7V6.2a.7.7 0 0 1 .7-.7Z' : 'M8 5.6a.9.9 0 0 1 1.36-.77l10.2 6.4a.9.9 0 0 1 0 1.54l-10.2 6.4A.9.9 0 0 1 8 18.4Z'} /></svg>; }
