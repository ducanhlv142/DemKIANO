# KUVKO Music

Trợ lý bắt nhịp và xướng âm: mở bản nhạc MusicXML, chọn đoạn, nghe đếm lấy đà, nghe giọng hát tên nốt đúng cao độ, rồi tự chơi với tiếng phách và bè đệm. Chạy hoàn toàn trên máy, không tài khoản, không gửi bản nhạc đi đâu.

## Chạy trên Windows PowerShell

Cách nhanh nhất: bấm đúp `kuvko-music.html` (bản một tệp), mở bằng Chrome hoặc Edge.

Chạy từ mã nguồn, cần [Node.js](https://nodejs.org) 22 trở lên:

```powershell
cd kuvko-music
npm install
npm run dev            # mở địa chỉ hiện ra, thường là http://localhost:5173
npm run dev -- --host  # để mở bằng điện thoại cùng Wi-Fi
npm run build:mot-tep  # tạo lại bản một tệp: dist-single/index.html
```

### Đọc ảnh và PDF bản in

Cần một máy tính (Windows, macOS hoặc Linux). Mọi việc chạy trên máy đó, không có ảnh nào được gửi lên mạng.

1. Cài [Node.js](https://nodejs.org) 22 trở lên.
2. Tự cài [Audiveris 5.11.0](https://github.com/Audiveris/audiveris/releases/tag/5.11.0): trên Windows tải `Audiveris-5.11.0-windows-x86_64.msi`. Không cần cài Java hay dữ liệu ngôn ngữ. Audiveris là phần mềm miễn phí, giấy phép AGPL-3.0; app không đóng gói kèm mà chỉ gọi bản bạn đã cài.
3. Bấm đúp `KUVKO-doc-anh.cmd` (hoặc chạy `npm run anh`). Trình duyệt mở `http://localhost:8765`. Trong app: Bài nhạc → **Mở ảnh hoặc PDF bản in**.

Các bước trong app: xoay, chỉnh nghiêng (app tự đo góc), cắt → nhận dạng → duyệt từng ô bên cạnh bản gốc, nghe từng ô, sửa nốt → **Dùng bản này để tập**. Nút này chỉ mở khi mọi ô đã duyệt. Bài đã duyệt được giữ trong trình duyệt để mở lần sau. Bản sai nhiều thì tải MusicXML, sửa trong MuseScore rồi nhập lại ngay ở màn hình duyệt.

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

## Tự kiểm tra trong 3 phút

1. **Một dòng (1 phút).** Mở app, bài *Gió qua đồi* đã chọn sẵn ô 9–12. Bấm **Mẫu rồi tập**, hạ tốc độ, bấm **Phát**. Bạn sẽ nghe một ô đếm, một lượt mẫu có giọng hát, một ô đếm nữa, rồi tới lượt mình. Trong ô 10–11 phách vẫn gõ, dải trên cùng đếm lùi số phách và hiện nốt vào lại (Rê5), sang ô 11 dải đổi vàng "Chuẩn bị". Lượt mới tự bắt đầu, không phải chạm máy.
2. **Hai khuông (1 phút).** Bài nhạc → *Hai khuông trò chuyện*. Tùy chỉnh → Khuông → *Khuông trên*, chế độ Mẫu rồi tập. Tới lượt bạn, chỉ còn khuông dưới làm đệm.
3. **Tiết tấu (1 phút).** Bài nhạc → *Trống cơ bản*. Giọng đếm suốt đoạn, không có Đô Rê Mi. Sau đó thử *Thuyền nhịp sáu tám*: hai phách lớn mỗi ô; bật "Gõ chia phách" để nghe ba móc đơn.

Muốn nghe riêng giọng: Bài nhạc → *Thử giọng xướng âm*, hoặc mở các tệp trong `clips/`.

## Trạng thái tính năng

| Tính năng | Trạng thái |
| --- | --- |
| Nhập .musicxml, .xml, .mxl; từ chối tệp hỏng, ENTITY, đường dẫn ngoài, bom nén | Đã chạy |
| Chọn đoạn bằng chạm hoặc số ô, lặp, đếm 0/1/2 ô, đổi tốc độ giữa nốt ngân, phát từ ô bất kỳ | Đã chạy |
| Dẫn nhịp cố định; nghe mẫu rồi tự chơi | Đã chạy |
| Năm lớp âm lượng riêng: phách, giọng đếm, xướng âm, đàn mẫu phần tôi, bè đệm | Đã chạy |
| Xướng âm Đô cố định, giọng nữ và nam | Đã chạy; cao độ và mốc đã đo, tên nốt mới được máy nhận dạng kiểm tra, **chưa có người Việt nghe duyệt** |
| Piano hai khuông, guitar hợp âm, clarinet chuyển âm, trống | Đã chạy với bài mẫu riêng |
| Ukulele | Có hồ sơ, dùng chung luồng guitar; chưa có bài thử riêng |
| Dấu nhắc lại đơn, chùm ba, chấm dôi, nối, luyến, lấy đà, đổi tempo | Đã chạy |
| Gán phím, pedal giả lập bàn phím, bù trễ hình–tiếng | Bàn phím đã chạy; **chưa thử pedal và tai nghe Bluetooth thật** |
| Ô kết volta, D.C./D.S./Coda | Chưa làm; app cảnh báo số ô trước khi phát và phát theo thứ tự ô viết |
| Nốt láy, tremolo, fermata | Chưa phát; có ghi chú trong Tùy chỉnh |
| Công cụ thu giọng ngay trong app | Chưa làm; thay giọng bằng tệp WAV, xem `tools/voice/README.md` |
| Ảnh JPG/PNG và PDF bản in: xoay, cắt, nhận dạng, duyệt và sửa từng ô, nhập lại MusicXML | Đã chạy trên Linux với Audiveris 5.11.0; **chưa thử trên Windows và với ảnh chụp bằng điện thoại thật** |
| Cảnh báo ô nghi sai, khuông bị bỏ sót | Thử nghiệm: bắt được lỗi trường độ và khuông sót, không bắt được nốt đọc nhầm cao độ |
| Bản viết tay, TAB, trống qua ảnh | Không hỗ trợ |
| Tệp MIDI, đàn MIDI, micro, chấm điểm | Chưa làm |

## Giới hạn cần biết

- Đã thử trên Chrome cho Linux với kích thước màn hình giả lập. Chưa thử iPhone, iPad, Android, Safari hay Firefox thật.
- Độ trễ thật tùy thiết bị. Các số đo mốc âm là đo ngoại tuyến, không phải độ trễ ra loa.
- Màn hình thấp với bản piano hai khuông: nếu hai hệ thống khuông không vừa, app cuộn từ nửa sau ô cuối dòng. Có thể khóa cuộn hoặc thu nhỏ khuông.
- Khi chọn một đoạn cắt ngang vùng nhắc lại, đoạn đó chỉ chơi một lượt và app báo trước.
- Ảnh: app tự xoay nghiêng nhưng chưa nắn được trang cong hoặc chụp chéo góc. Kết quả nhận dạng tùy bản in, xem bảng đo trong `STATUS.md`. Luôn phải duyệt.

## Cấu trúc

`src/importer` đọc tệp · `src/model` mô hình, phân số chính xác · `src/playback` trình tự phát và các lượt · `src/audio` bộ lập lịch, giọng, âm tổng hợp, dựng ngoại tuyến · `src/ui` giao diện · `omr` dịch vụ local gọi Audiveris. Tên sản phẩm nằm ở `src/config.ts`.

## Giấy phép thành phần

Mã nguồn dùng React, Vite, fflate (MIT), OpenSheetMusicDisplay (BSD-3-Clause), PDF.js (Apache-2.0). Audiveris (AGPL-3.0) do người dùng tự cài, chạy thành tiến trình riêng và không nằm trong gói này; nếu sau này muốn phát hành kèm Audiveris thì phải tuân thủ AGPL cho phần đó. Các bài mẫu tự viết, CC0. Nguồn giọng: `src/voice/NGUON-GIONG.md`.
