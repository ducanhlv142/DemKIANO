![KUVKO](docs/brand/kuvko-logo-horizontal-auto.svg)

# DemKIANO

Trợ lý bắt nhịp và xướng âm: mở bản nhạc MusicXML, chọn đoạn, nghe đếm lấy đà, nghe giọng hát tên nốt đúng cao độ, rồi tự chơi với tiếng phách và bè đệm. Chạy hoàn toàn trên máy, không tài khoản, không gửi bản nhạc đi đâu.

## Chạy trên Windows: bấm đúp một tệp

Tải [`DemKIANO.bat`](DemKIANO.bat) về máy rồi bấm đúp. Chỉ cần đúng tệp này. Lần đầu nó tự:

1. tải Node.js bản di động nếu máy chưa có bản đủ mới,
2. tải app từ kho này và dựng,
3. tải Audiveris 5.11.0 để đọc ảnh và PDF,
4. chạy app và mở trình duyệt ở `http://localhost:8765`.

Không cần quyền quản trị và không có câu hỏi nào trong lúc cài. Riêng Windows có thể tự hiện cảnh báo với tệp tải từ mạng ("Windows protected your PC"): bấm **More info** rồi **Run anyway**; tệp .bat không tắt được cảnh báo này. Lần sau bấm đúp là mở ngay; nếu kho có bản mới thì tệp tự lấy bản mới. Chạy tệp trong thư mục `git clone` cũng được: sau `git pull`, bấm đúp lại là tệp tự dựng lại app, tắt bản cũ còn đang chạy và chuyển trình duyệt sang bản mới. Đóng cửa sổ đen để tắt app. Mọi thứ nằm trong `%LOCALAPPDATA%\DemKIANO` (hoặc `C:\ProgramData\DemKIANO` khi tên người dùng Windows có dấu); xóa thư mục đó là gỡ sạch.

Bản một tệp `demkiano.html` mở được bằng cách bấm đúp, không cần cài gì, nhưng không đọc ảnh và không lưu ngoại tuyến như trang web.

Đưa lên địa chỉ công khai: xem [docs/PHAT-HANH.md](docs/PHAT-HANH.md).

### Chạy từ mã nguồn

Cần [Node.js](https://nodejs.org) 22.13 trở lên:

```powershell
npm ci
npm run dev            # http://localhost:5173
npm run dev -- --host  # điện thoại cùng Wi-Fi
npm run build:mot-tep  # bản một tệp: dist-single/index.html
```

### Đọc ảnh và PDF bản in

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

## Tự kiểm tra trong 3 phút

1. **Một dòng (1 phút).** Mở app, bấm **Tập thử ngay**. App mở bài *Gió qua đồi*, ô 9–12. Bạn sẽ nghe một ô đếm, một lượt mẫu có giọng hát, một ô đếm nữa, rồi tới lượt mình. Trong ô 10–11 phách vẫn gõ, dải trên cùng đếm lùi số phách và hiện nốt vào lại (Rê5), sang ô 11 dải đổi vàng "Chuẩn bị". Lượt mới tự bắt đầu, không phải chạm máy.
2. **Hai khuông (1 phút).** Chạm tên bài → *Hai khuông trò chuyện*. Tùy chỉnh → Phần tập → Khuông → *Khuông trên*, rồi Cách tập → *Mẫu rồi tập*. Tới lượt bạn, chỉ còn khuông dưới làm đệm.
3. **Tiết tấu (1 phút).** Chạm tên bài → *Trống cơ bản*. Giọng đếm suốt đoạn, không có Đô Rê Mi. Sau đó thử *Thuyền nhịp sáu tám*: hai phách lớn mỗi ô; bật Cách tập → "Gõ chia đôi phách" để nghe ba móc đơn.

Muốn so và chọn giọng: Âm thanh → *Giọng xướng âm*, hoặc mở các tệp trong `clips/`.

## Trạng thái tính năng

**Đã kiểm chứng** nghĩa là có kiểm thử tự động hoặc phép đo chạy thật trên Chrome máy tính, không phải trên điện thoại thật.

| Tính năng | Trạng thái |
| --- | --- |
| Nhập .musicxml, .xml, .mxl; từ chối tệp hỏng, ENTITY, đường dẫn ngoài, bom nén | Đã kiểm chứng |
| Tập thử ngay, chọn đoạn, lặp, đếm 0/1/2 ô, đổi tốc độ giữa nốt ngân, phát từ ô bất kỳ | Đã kiểm chứng |
| Dẫn nhịp cố định; nghe mẫu rồi tự chơi; 50 vòng không trôi | Đã kiểm chứng |
| Cao độ và mốc vào của 6 giọng xướng âm | Đã kiểm chứng bằng phép đo |
| Nghe rõ tên nốt, giọng nghe dễ chịu | **Chưa đạt**: người dùng nghe bản cũ thấy dính chữ; bản dựng lại chưa được nghe duyệt |
| Piano hai khuông, guitar hợp âm, clarinet chuyển âm, trống | Đã kiểm chứng với bài mẫu |
| Ukulele | Thử nghiệm: dùng chung luồng guitar, chưa có bài thử riêng |
| Dấu nhắc lại đơn, chùm ba, chấm dôi, nối, luyến, lấy đà, đổi tempo | Đã kiểm chứng |
| Thanh điều khiển gọn: nút Phát và bốn mục Đoạn, Tốc độ, Cách tập, Âm thanh; mỗi mục mở một bảng, vẫn bấm Phát được khi bảng đang mở; vạch tiến độ kéo được | Đã kiểm chứng trên Chrome giả lập điện thoại, máy tính bảng, máy tính; chưa thử iPhone thật |
| Sáu sân khấu có chuyển động, đổi được khi đang phát, nhớ lựa chọn; chế độ chuyển động nhẹ | Đã kiểm chứng |
| Lưu bài trên máy, tập tiếp đúng chỗ dừng, xóa một bài hoặc tất cả | Đã kiểm chứng |
| Tập khi mất mạng, báo phần tải thiếu, cập nhật không ngắt nhịp | Đã kiểm chứng trên Chrome máy tính |
| Giữ màn hình sáng khi tập | Chưa xác minh trên máy thật |
| Thêm vào màn hình chính iPhone, Android; Safari; chế độ máy bay | Chưa xác minh |
| Đọc ảnh và PDF bản in, vào tập ngay, xem và sửa từng ô khi muốn | Thử nghiệm: đã chạy với Audiveris thật; chưa thử ảnh chụp bằng điện thoại thật |
| Pedal, tai nghe Bluetooth | Chưa xác minh |
| Ô kết thay đổi (volta) | Có; kể cả khi máy đọc sót số lần hoặc vạch đóng |
| D.C./D.S./Coda | Chưa làm; app cảnh báo số ô trước khi phát |
| Tự sửa trường độ ô đọc sai theo nhịp | Thử nghiệm; đánh dấu ✎ và hoàn tác được từng ô. Không tự sửa cao độ |
| Đàn tranh, đàn tỳ bà | Âm tổng hợp (Karplus–Strong), chưa có rung, nhấn, vê |
| Nốt láy, tremolo, fermata | Chưa làm; có ghi chú trong Tùy chỉnh |
| Thu giọng trong app, MIDI, micro, chấm điểm, bản viết tay, TAB | Chưa làm |

## Giới hạn cần biết

- Đã thử trên Chrome cho Linux với kích thước màn hình giả lập. Chưa thử iPhone, iPad, Android, Safari hay Firefox thật.
- Độ trễ thật tùy thiết bị. Các số đo mốc âm là đo ngoại tuyến, không phải độ trễ ra loa.
- Màn hình thấp với bản piano hai khuông: nếu hai hệ thống khuông không vừa, app cuộn từ nửa sau ô cuối dòng. Có thể khóa cuộn hoặc thu nhỏ khuông.
- Khi chọn một đoạn cắt ngang vùng nhắc lại, đoạn đó chỉ chơi một lượt và app báo trước.
- Ảnh: app tự xoay nghiêng nhưng chưa nắn được trang cong hoặc chụp chéo góc. Kết quả nhận dạng tùy bản in, xem bảng đo trong `STATUS.md`. Nên xem lại các ô app báo nghi sai.

## Cấu trúc

`src/importer` đọc tệp · `src/model` mô hình, phân số chính xác · `src/playback` trình tự phát và các lượt · `src/audio` bộ lập lịch, giọng, âm tổng hợp, dựng ngoại tuyến · `src/ui` giao diện (`src/ui/stage` tranh, màu và chữ của các sân khấu) · `src/pwa` bộ ngoại tuyến và cập nhật · `omr` dịch vụ local gọi Audiveris. Tên sản phẩm nằm ở `src/config.ts`.

## Giấy phép thành phần

`vendor/homr-web` là phần mềm của người khác, giấy phép AGPL-3.0 kèm phép dùng trong app, nguồn và mô hình ghi ở [vendor/homr-web/NGUON.md](vendor/homr-web/NGUON.md); ONNX Runtime Web (MIT), OpenCV.js (Apache-2.0). Mã nguồn dùng React, Vite, fflate (MIT), Workbox (MIT), OpenSheetMusicDisplay (BSD-3-Clause), PDF.js (Apache-2.0). Phông chữ Lora và Be Vietnam Pro (SIL OFL 1.1, giấy phép kèm trong `src/ui/stage/fonts`). Logo KUVKO lấy từ kho kuvko-brand v1.1.0. Audiveris (AGPL-3.0) do người dùng tự cài, chạy thành tiến trình riêng và không nằm trong gói này; nếu sau này muốn phát hành kèm Audiveris thì phải tuân thủ AGPL cho phần đó. Các bài mẫu tự viết, CC0. Nguồn giọng: `src/voice/NGUON-GIONG.md`.
