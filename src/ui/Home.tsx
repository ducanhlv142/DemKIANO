import { useState, useSyncExternalStore } from 'react';
import { APP_NAME, VERSION } from '../config';
import { applyUpdate, install, offline, refreshApp, retryOffline } from '../pwa/offline';
import kuvko from './brand/kuvko-logo-horizontal-currentcolor.svg?raw';
import type { LastSong } from './storage';
import { StageGrid } from './stage/StagePicker';
import type { StageId } from './stage/stages';

const mb = (n: number) => `${(n / 1e6).toLocaleString('vi', { maximumFractionDigits: 1 })} MB`;
export const useOffline = () => useSyncExternalStore(offline.subscribe, offline.get);
/** Gọi tên phần còn thiếu theo cách người dùng hiểu. */
function part(url: string) { return /giong\/dem/.test(url) ? 'giọng đếm' : /giong\//.test(url) ? 'giọng xướng âm' : /\.(png|svg|ico|webmanifest)$/.test(url) ? 'biểu tượng' : /\.css$/.test(url) ? 'giao diện' : 'mã ứng dụng'; }

export function OfflineNote() {
  const s = useOffline();
  if (s.k === 'khong-ho-tro') return <p className="off" data-testid="offline">Trình duyệt này không lưu được app để tập khi mất mạng. Bạn vẫn tập bình thường khi có mạng.</p>;
  if (s.k === 'dang-tai') return <p className="off" data-testid="offline" role="status">Đang tải để tập được khi mất mạng. Bạn cứ tập, không phải chờ.</p>;
  if (s.k === 'san-sang') return <p className="off ok" data-testid="offline" role="status">✓ Sẵn sàng tập ngoại tuyến ({mb(s.bytes)})</p>;
  return <p className="off bad" data-testid="offline" role="status">Chưa tải đủ để tập khi mất mạng{s.missing.length ? `, còn thiếu ${[...new Set(s.missing.map(part))].join(', ')}` : ''}. Phần đã tải vẫn dùng được. <button type="button" onClick={() => void retryOffline()}>Thử lại</button></p>;
}

/** Chỉ hiện khi không phát, để không che nốt và không ngắt nhịp. */
export function UpdateBar({ onSave }: { onSave(): void }) {
  const s = useOffline(), [later, setLater] = useState(false), [msg, setMsg] = useState('');
  if (!(s.update || s.stale) || later) return null;
  return <div className="toast" role="status" data-testid="update"><div><b>Có bản mới của {APP_NAME}.</b><p>{msg || 'Bài đã lưu và tùy chọn của bạn được giữ nguyên.'}</p></div>
    <span className="pair"><button type="button" onClick={() => { onSave(); void applyUpdate().then((m) => { if (m) setMsg(m); }); }}>Cập nhật</button><button type="button" onClick={() => setLater(true)}>Để sau</button></span></div>;
}

export function Home({ last, onTry, onResume, onOpen, onHelp, stage, onStage }: { last: LastSong | null; onTry(): void; onResume(): void; onOpen(): void; onHelp(): void; stage: StageId; onStage(id: StageId): void }) {
  return <div className="home" role="region" aria-label="Màn hình đầu">
    <div className="homein">
      {/* Tệp logo chính thức, nhúng nguyên để hai chữ K ăn theo màu nền sân khấu */}
      <div className="kuvko" dangerouslySetInnerHTML={{ __html: kuvko }} />
      <h1>{APP_NAME}</h1><p className="lede">Nghe mẫu, bắt nhịp, xướng âm và tập từng đoạn cùng bản nhạc.</p>
      {last && <button type="button" className="big1" onClick={onResume}><b>Tập tiếp</b><span>{last.title}, {last.range}, {last.bpm}</span></button>}
      <button type="button" className={last ? 'big2' : 'big1'} onClick={onTry}><b>Tập thử ngay</b><span>Bài 12 ô có sẵn: nghe mẫu một lượt rồi tự chơi, có hai ô nghỉ</span></button>
      <button type="button" className="big2" onClick={onOpen}><b>Mở bản nhạc</b><span>MusicXML trên máy, bài đã lưu hoặc bài mẫu</span></button>
      <UpdateBar onSave={() => undefined} />
      <StageGrid small value={stage} onPick={onStage} />
      <OfflineNote />
      <button type="button" className="link" onClick={onHelp}>Trợ giúp và thêm vào màn hình chính</button>
    </div>
  </div>;
}

export function Help({ onClose }: { onClose(): void }) {
  const [msg, setMsg] = useState(''); useOffline();
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return <aside className="panel" aria-label="Trợ giúp">
    <header><h2>Trợ giúp</h2><button type="button" onClick={onClose}>Đóng</button></header>
    <h3>Tập khi mất mạng</h3><OfflineNote />
    <p className="hint">Bài mẫu, tiếng phách, giọng đếm, hai giọng Nữ 1 và Nam 1 nằm sẵn trong app. Giọng khác dùng được khi mất mạng sau lần tải đầu. Muốn mở lại bài riêng, hãy bấm “Lưu trên máy này”.</p>
    {!install.standalone() && <><h3>Thêm vào màn hình chính (tùy chọn)</h3>
      {install.canPrompt() && <button type="button" className="wide" onClick={() => void install.prompt()}>Cài {APP_NAME}</button>}
      {ios ? <ol className="steps"><li>Mở trang này bằng Safari, bấm nút Chia sẻ hoặc mở menu của Safari.</li><li>Chọn “Thêm vào Màn hình chính”.</li><li>Bật “Mở dưới dạng ứng dụng web” nếu có, rồi chạm “Thêm”.</li></ol>
        : !install.canPrompt() && <ol className="steps"><li>Trên Android, mở trang bằng Chrome rồi bấm menu ba chấm.</li><li>Chọn “Thêm vào màn hình chính” hoặc “Cài đặt ứng dụng”.</li><li>Trên máy tính, bấm biểu tượng cài đặt ở cuối thanh địa chỉ của Chrome hoặc Edge, nếu có.</li></ol>}
      <p className="hint">Sau khi thêm, mở từ biểu tượng mới lúc vẫn còn mạng, đợi hiện “Sẵn sàng tập ngoại tuyến” rồi mới lưu bài riêng. Trình duyệt và biểu tượng trên màn hình chính có thể giữ dữ liệu riêng, nên bài đã lưu ở nơi này chưa chắc có ở nơi kia.</p></>}
    <h3>Bài riêng của bạn</h3>
    <p className="hint">Bản nhạc chỉ được mở trên thiết bị này, không gửi đi đâu và không có theo dõi. Trình duyệt có thể tự dọn dữ liệu khi máy đầy, vì vậy hãy giữ tệp gốc.</p>
    <h3>Khi app chạy lạ</h3>
    <button type="button" className="wide ghost" onClick={() => void refreshApp().then((m) => { if (m) setMsg(m); })}>Làm mới bộ ứng dụng (giữ bài đã lưu)</button>
    {msg && <p role="alert">{msg}</p>}
    <p className="hint">Đọc ảnh và PDF trong trình duyệt: Uses homr (<a href="https://github.com/liebharc/homr" target="_blank" rel="noreferrer">https://github.com/liebharc/homr</a>), licensed under AGPL-3.0, qua bản chuyển <a href="https://github.com/claudiamatosa/homr-web" target="_blank" rel="noreferrer">homr-web</a>. Mô hình: homr model weights by the homr contributors, CC BY-SA 4.0.</p>
    <p className="hint">Phiên bản {VERSION}</p>
  </aside>;
}
