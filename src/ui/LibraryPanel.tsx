import { useState } from 'react';
import type { SavedSong } from './library';
import { Icon } from './icons';
import { SAMPLES } from './samples';

export interface LibraryProps {
  canScan: boolean; saved: SavedSong[]; /** Bài đang mở */ current: { kind: 'mau' | 'luu' | 'tam'; id: string } | null;
  onFile(): void; onScan(): void; onSaved(s: SavedSong): void; onSample(id: string): void; onRemove(s: SavedSong): void;
}
const day = (t: number) => new Date(t).toLocaleDateString('vi', { day: 'numeric', month: 'numeric', year: 'numeric' });

/** Thêm bài, bài của bạn, bài mẫu. Dùng chung ở màn hình đầu và ở bảng Bài nhạc. */
export function Library({ canScan, saved, current, onFile, onScan, onSaved, onSample, onRemove, onTry }: LibraryProps & { onTry?: () => void }) {
  const [asking, setAsking] = useState('');
  return <div className="lib">
    {!onTry && <ImportButtons {...{ canScan, onFile, onScan }} />}
    {saved.length > 0 && <section><h3>Bài của bạn</h3><ul className="songs mine">{saved.map((s) => { const cur = current?.kind === 'luu' && s.key === current.id; return <li key={s.key}>
      <button type="button" className="song" aria-current={cur} onClick={() => onSaved(s)}><i className="tile"><Icon n={s.source === 'anh' ? 'photo' : 'file'} /></i><span><b>{s.title}</b><small>{s.source === 'anh' ? 'Đọc từ ảnh' : 'Từ tệp'}, lưu ngày {day(s.savedAt)}</small></span></button>
      <button type="button" className={asking === s.key ? 'del sure' : 'del'} aria-label={asking === s.key ? `Xóa thật ${s.title}` : `Xóa ${s.title}`} onBlur={() => setAsking('')} onClick={() => { if (asking === s.key) { setAsking(''); onRemove(s); } else setAsking(s.key); }}>{asking === s.key ? 'Xóa thật?' : <Icon n="trash" />}</button></li>; })}</ul></section>}
    <section><div className="sampleHead"><h3>Bài mẫu</h3>{onTry && <button type="button" onClick={onTry}>Tập thử ngay <Icon n="ear" /></button>}</div><ul className="songs samples">{SAMPLES.map((s) => <li key={s.id}><button type="button" className="song" aria-current={current?.kind === 'mau' && s.id === current.id} onClick={() => onSample(s.id)}><i className="tile meter" aria-hidden="true"><u>{s.meter[0]}</u><u>{s.meter[1]}</u></i><span><b>{s.name}</b><small>{s.about}</small></span></button></li>)}</ul></section>
  </div>;
}

export function ImportButtons({ canScan, onFile, onScan }: Pick<LibraryProps, 'canScan' | 'onFile' | 'onScan'>) {
  return <>
    <div className={canScan ? 'adds' : 'adds one'}>
      {canScan && <button type="button" aria-label="Mở ảnh hoặc PDF bản in" onClick={onScan}><Icon n="photo" /><b>Ảnh hoặc PDF</b><span>Chụp bản in hoặc chọn tệp</span></button>}
      <button type="button" aria-label="Mở tệp MusicXML" onClick={onFile}><Icon n="file" /><b>Tệp MusicXML</b><span>.musicxml, .xml, .mxl</span></button>
    </div>
    {!canScan && <p className="hint">Muốn đọc ảnh hoặc PDF, hãy dùng bản trên web hoặc chạy app bằng DemKIANO.bat.</p>}
  </>;
}
