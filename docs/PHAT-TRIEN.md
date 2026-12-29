# Dành cho người làm phần mềm

## Chạy từ mã nguồn

Cần [Node.js](https://nodejs.org) 22.13 trở lên:

```powershell
npm ci
npm run dev            # http://localhost:5173
npm run dev -- --host  # điện thoại cùng Wi-Fi
npm run build:mot-tep  # bản một tệp: dist-single/index.html
```

## Đọc ảnh và PDF bản in

Trên trang công khai, app đọc ngay trong trình duyệt bằng [homr](https://github.com/liebharc/homr) (bản [homr-web](https://github.com/claudiamatosa/homr-web)): không cần máy tính, bản nhạc không rời thiết bị, đọc lại được khi mất mạng. Lần đầu tải khoảng 175 MB, mỗi trang mất chừng nửa phút đến một phút rưỡi và cần khoảng 0,8 GB bộ nhớ trống (RAM, không phải ổ đĩa). Chưa đọc được trống và TAB; chưa thử trên iPhone thật.

Bản chạy trên máy tính dùng Audiveris; mọi việc cũng chạy trên máy đó, không có ảnh nào gửi lên mạng. Trên Windows, `DemKIANO.bat` đã lo sẵn. Trên macOS hoặc Linux, tự cài [Audiveris 5.11.0](https://github.com/Audiveris/audiveris/releases/tag/5.11.0) rồi chạy `npm run build; npm run anh`. Trong app: Bài nhạc → **Mở ảnh hoặc PDF bản in**.

Các bước trong app: xoay, chỉnh nghiêng (app tự đo góc), cắt → nhận dạng → vào thẳng màn hình tập, bấm **Phát** là chạy cả bài. Nếu máy nghi ô nào đọc sai, app báo số ô; bấm **Xem và sửa** để so với bản gốc, nghe từng ô, cả dòng hoặc từ ô đó tới hết. Việc xem lại là tùy chọn (người dùng đổi ngày 28/12/2026, thay quy tắc bắt buộc duyệt ở mục 8.1 và 11.1 của đặc tả V3). Bài đọc từ ảnh được tự lưu trong trình duyệt trên máy này. PDF có trang bìa hoặc trang trống vẫn được nối thành một bài. Tải lại trang thì không còn ảnh gốc để so; muốn so lại thì quét lại.

```powershell
npm run anh                                  # chỉ máy này mở được
npm run anh:wifi                             # điện thoại cùng Wi-Fi mở được, địa chỉ có mã truy cập
$env:AUDIVERIS_PATH = "D:\Audiveris\Audiveris.exe"   # nếu cài ở chỗ khác
```

Kiểm thử:

```powershell
npm run typecheck; npm run lint; npm test; npm run build; npm run build:mot-tep
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
npm run e2e
```

## Cấu trúc

`src/importer` đọc tệp · `src/model` mô hình, phân số chính xác · `src/playback` trình tự phát và các lượt · `src/audio` bộ lập lịch, giọng, âm tổng hợp, dựng ngoại tuyến · `src/ui` giao diện (`src/ui/stage` tranh, màu và chữ của các sân khấu) · `src/pwa` bộ ngoại tuyến và cập nhật · `omr` dịch vụ local gọi Audiveris. Tên sản phẩm nằm ở `src/config.ts`.

Sách hướng dẫn cho người dùng dựng bằng [tools/huong-dan](../tools/huong-dan/README.md).
