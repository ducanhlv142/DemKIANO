import { Instrument } from './Instrument';
import { SAMPLE_BY_PROFILE } from './profiles';
import { useState, useSyncExternalStore } from 'react';
import { APP_NAME, VERSION } from '../config';
import { applyUpdate, install, offline, refreshApp, retryOffline } from '../pwa/offline';
import kuvko from './brand/kuvko-logo-horizontal-currentcolor.svg?raw';
import type { LastSong } from './storage';
import { Icon, NoteGlyph, PlayIcon } from './icons';
import { Sheet } from './kit';
import { SAMPLES } from './samples';
import { ImportButtons, Library, type LibraryProps } from './LibraryPanel';

const mb = (n: number) => `${(n / 1e6).toLocaleString('vi', { maximumFractionDigits: 1 })} MB`;
export const useOffline = () => useSyncExternalStore(offline.subscribe, offline.get);
/** Gọi tên phần còn thiếu theo cách người dùng hiểu. */
function part(url: string) { return /giong\/dem/.test(url) ? 'giọng đếm' : /giong\//.test(url) ? 'giọng xướng âm' : /\.(png|svg|ico|webmanifest)$/.test(url) ? 'biểu tượng' : /\.css$/.test(url) ? 'giao diện' : 'mã ứng dụng'; }

export function OfflineNote() {
  const s = useOffline();
  if (s.k === 'khong-ho-tro') return <p className="off" data-testid="offline">Trình duyệt này không lưu được app để tập khi mất mạng. Bạn vẫn tập bình thường khi có mạng.</p>;
  if (s.k === 'dang-tai') return <p className="off" data-testid="offline" role="status">Đang tải để tập được khi mất mạng. Bạn cứ tập, không phải chờ.</p>;
  if (s.k === 'san-sang') return <p className="off ok" data-testid="offline" role="status"><Icon n="check" />Sẵn sàng tập ngoại tuyến ({mb(s.bytes)})</p>;
  return <p className="off bad" data-testid="offline" role="status">Chưa tải đủ để tập khi mất mạng{s.missing.length ? `, còn thiếu ${[...new Set(s.missing.map(part))].join(', ')}` : ''}. Phần đã tải vẫn dùng được. <button type="button" className="btn small" onClick={() => void retryOffline()}>Thử lại</button></p>;
}

/** Chỉ hiện khi không phát, để không che nốt và không ngắt nhịp. */
export function UpdateBar({ onSave }: { onSave(): void }) {
  const s = useOffline(), [later, setLater] = useState(false), [msg, setMsg] = useState('');
  if (!(s.update || s.stale) || later) return null;
  return <div className="toast" role="status" data-testid="update"><div><b>Có bản mới của {APP_NAME}.</b><p>{msg || 'Bài đã lưu và tùy chọn của bạn được giữ nguyên.'}</p></div>
    <span className="pair"><button type="button" className="btn small gold" onClick={() => { onSave(); void applyUpdate().then((m) => { if (m) setMsg(m); }); }}>Cập nhật</button><button type="button" className="btn small" onClick={() => setLater(true)}>Để sau</button></span></div>;
}

export function Home({ instrument, onInstrument, pending, last, onTry, onChoose, onResume, onHelp, onStage, lib }: { instrument: string; onInstrument(id: string): void; pending: string | null; last: LastSong | null; onTry(): void; onChoose(id: string, mode: 'steady' | 'echo'): void; onResume(): void; onHelp(): void; onStage(): void; lib: LibraryProps }) {
  const [choice, setChoice] = useState('');
  const available = (id: string) => (id === 'pending' && pending) || lib.saved.some((s) => s.key === id) || SAMPLES.some((s) => s.id === id);
  const selected = available(choice) ? choice : pending ? 'pending' : SAMPLE_BY_PROFILE[instrument] ?? (last && available(last.id) ? last.id : SAMPLES[0]!.id);
  return <div className="home" role="region" aria-label="Màn hình đầu">
    <header className="hometop">
      {/* Tệp logo chính thức, nhúng nguyên để hai chữ K ăn theo màu nền sân khấu */}
      <div className="kuvko" dangerouslySetInnerHTML={{ __html: kuvko }} />
      <button type="button" className="round" aria-label="Đổi sân khấu" onClick={onStage}><Icon n="curtain" /></button>
      <button type="button" className="round" aria-label="Trợ giúp và thêm vào màn hình chính" onClick={onHelp}><Icon n="help" /></button>
    </header>
    <div className="hero">
      <div className="readingHead"><h1>{APP_NAME}</h1><p>Đọc nốt và giữ nhịp để bạn đàn theo</p></div>
      <Instrument id={instrument} change={(id) => { setChoice(''); onInstrument(id); }} />
      <section className="entry">
        <h2>Nhập bản nhạc</h2>
        <ImportButtons {...lib} />
      </section>
      <section className="starts">
        <h2>Chọn cách chơi</h2>
        <label className="pickSong"><span>Bài nhạc</span>
          <select aria-label="Chọn bài nhạc" value={selected} onChange={(e) => setChoice(e.target.value)}>
            {pending && <option value="pending">{pending} · Chưa lưu</option>}
            {lib.saved.length > 0 && <optgroup label="Bài của bạn">{lib.saved.map((s) => <option key={s.key} value={s.key}>{s.title}</option>)}</optgroup>}
            <optgroup label="Bài mẫu">{SAMPLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
          </select><Icon n="down" />
        </label>
        <button type="button" className="start" onClick={() => onChoose(selected, 'steady')}>
          <i className="disc"><Icon n="sliders" /></i><span><b>Chơi theo yêu cầu</b><small>Nghe đọc liên tục. Tự chọn đoạn và tốc độ.</small></span><Icon n="next" />
        </button>
        <button type="button" className="start" onClick={() => onChoose(selected, 'echo')}>
          <i className="disc"><PlayIcon on={false} /></i><span><b>Chơi theo mẫu</b><small>Nghe đọc một lượt, rồi tự đàn theo phách.</small></span><Icon n="next" />
        </button>
      </section>
      <UpdateBar onSave={() => undefined} />
    </div>
    <div className="shelf">
      {last && <button type="button" className="start resume" onClick={onResume}><i className="disc"><Icon n="start" /></i><span><b>Tập tiếp</b><small>{last.title}, <span className="nw">{last.range}</span>, <span className="nw"><NoteGlyph unit={last.bpm.split(' ')[0]!} /> {last.bpm.split(' ').pop()}</span></small></span></button>}
      <Library {...lib} onTry={onTry} />
      <OfflineNote />
    </div>
  </div>;
}

export function Help({ onClose, onBack, out }: { onClose(): void; onBack?: () => void; out: boolean }) {
  const [msg, setMsg] = useState(''); useOffline();
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return <Sheet title="Trợ giúp" kind="full" out={out} onClose={onClose} onBack={onBack}>
    <h3>Tập khi mất mạng</h3><OfflineNote />
    <p className="hint">Bài mẫu, tiếng phách, giọng đếm, hai giọng Nữ 1 và Nam 1 nằm sẵn trong app. Giọng khác dùng được khi mất mạng sau lần tải đầu. Muốn mở lại bài riêng, hãy bấm “Lưu trên máy này”.</p>
    {!install.standalone() && <><h3>Thêm vào màn hình chính (tùy chọn)</h3>
      {install.canPrompt() && <button type="button" className="btn gold wide" onClick={() => void install.prompt()}>Cài {APP_NAME}</button>}
      {ios ? <ol className="steps"><li>Mở trang này bằng Safari, bấm nút Chia sẻ hoặc mở menu của Safari.</li><li>Chọn “Thêm vào Màn hình chính”.</li><li>Bật “Mở dưới dạng ứng dụng web” nếu có, rồi chạm “Thêm”.</li></ol>
        : !install.canPrompt() && <ol className="steps"><li>Trên Android, mở trang bằng Chrome rồi bấm menu ba chấm.</li><li>Chọn “Thêm vào màn hình chính” hoặc “Cài đặt ứng dụng”.</li><li>Trên máy tính, bấm biểu tượng cài đặt ở cuối thanh địa chỉ của Chrome hoặc Edge, nếu có.</li></ol>}
      <p className="hint">Sau khi thêm, mở từ biểu tượng mới lúc vẫn còn mạng, đợi hiện “Sẵn sàng tập ngoại tuyến” rồi mới lưu bài riêng. Trình duyệt và biểu tượng trên màn hình chính có thể giữ dữ liệu riêng, nên bài đã lưu ở nơi này chưa chắc có ở nơi kia.</p></>}
    <h3>Bài riêng của bạn</h3>
    <p className="hint">Bản nhạc chỉ được mở trên thiết bị này, không gửi đi đâu và không có theo dõi. Trình duyệt có thể tự dọn dữ liệu khi máy đầy, vì vậy hãy giữ tệp gốc.</p>
    <h3>Khi app chạy lạ</h3>
    <button type="button" className="btn wide" onClick={() => void refreshApp().then((m) => { if (m) setMsg(m); })}>Làm mới bộ ứng dụng (giữ bài đã lưu)</button>
    {msg && <p className="alert" role="alert">{msg}</p>}
    <h3>Giấy phép</h3>
    <p className="hint">Đọc ảnh và PDF trong trình duyệt: Uses homr (<a href="https://github.com/liebharc/homr" target="_blank" rel="noreferrer">https://github.com/liebharc/homr</a>), licensed under AGPL-3.0, qua bản chuyển <a href="https://github.com/claudiamatosa/homr-web" target="_blank" rel="noreferrer">homr-web</a>. Mô hình: homr model weights by the homr contributors, CC BY-SA 4.0.</p>
    <p className="hint">Phiên bản {VERSION}</p>
  </Sheet>;
}
