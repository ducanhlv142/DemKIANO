# Tiến độ (28/12/2026)

Phiên bản 1.0.0 theo đặc tả V3. Bảng trạng thái từng tính năng nằm trong [docs/TINH-NANG.md](docs/TINH-NANG.md).

## Kết quả kiểm thử gần nhất
Môi trường: Linux, Node 22, Chrome 159 không màn hình. `npm run check` đạt: typecheck, lint, 88/88 unit, 54/54 Playwright (20 đo âm thanh, 26 luồng trình duyệt và đọc ảnh, 8 luồng ngoại tuyến và cập nhật). WebKit không tải được trong môi trường này nên chưa thử.

Ngoại tuyến (hồ sơ Chrome thật trên đĩa, tắt máy chủ và bật chế độ offline trước khi mở lại):

- Bộ tải để tập khi mất mạng: khoảng 5 MB. Mỗi giọng tùy chọn thêm 1,3–1,5 MB khi được chọn.
- Chưa từng bấm phát, mở lại khi mất mạng: phát được bài mẫu, phách, giọng đếm, giọng hát.
- Bài riêng: lưu, đổi đoạn, tốc độ, khuông, đóng, mở lại khi mất mạng đúng thiết lập và đúng ô đã dừng, không tự phát. Nhập thêm tệp MXL khi mất mạng được. Mọi yêu cầu mạng chỉ là GET tệp của app, không có tên bài hay nội dung.
- Đổi bản A sang B khi đang lặp: trang không tải lại, không hỏi khi đang phát; tải hỏng thì giữ A; Để sau; tab khác đang tập thì chưa đổi; cập nhật xong bài và tùy chọn còn nguyên.
- Thiếu một giọng ở lần tải đầu: nói rõ thiếu gì, vẫn tập được, Thử lại thì đủ. Hết chỗ lưu: báo đúng, vẫn tập.
- 50 vòng bốn ô ở 60: 1000 giây khi đếm lại mỗi vòng, 804 giây khi chỉ đếm vòng đầu.
- Chạy qua máy chủ thử của Cloudflare (`wrangler dev` 4.177.0): đúng loại tệp, tệp thiếu trả 404, chính sách bảo mật không chặn phần nào của app, ngoại tuyến chạy.

`DemKIANO.bat` trên máy Windows Server của GitHub không có Node trong PATH, chỉ có mình tệp .bat (workflow `thu-windows.yml`, hai hồ sơ: tên thường và tên có dấu): tự tải Node, app, Audiveris, mở trang và đọc được một trang nhạc in. Lần đầu khoảng 3–4 phút, không hỏi gì. Chưa thử `Phat-hanh.bat` với tài khoản thật và chưa thử Windows 10/11 của người dùng.

Đọc ảnh và PDF trong trình duyệt (homr-web 81e5d14 có sửa, xem vendor/homr-web/NGUON.md, chỉ WebAssembly):

- Bộ đọc homr 1.0.0 gốc so với Audiveris 5.11 trên 9 trang dựng bằng Verovio và 9 trang đó làm giả ảnh chụp (nghiêng, phối cảnh, bóng, mờ): homr đúng hẳn 71% và 72% số ô, Audiveris 52% và 34%, đều chưa qua bước app tự sửa. Hai trang (berlin, foster) kéo cả hai xuống thấp như nhau, nghi mốc so sánh lệch chứ chưa rõ. Chưa đo trên ảnh chụp thật; trang dựng bằng Verovio có thể giống dữ liệu huấn luyện của homr nên kết quả thật có thể thấp hơn.
- Sau khi tăng tốc ngày 29/12/2026, bản trong Chrome cho điểm bằng homr gốc trên cả 18 trang. Máy 4 nhân: 7 đến 39 giây mỗi trang; trang 4 khuông 22 giây còn 10–18, trang 12 khuông 71 giây còn 32–37, một luồng 122 giây còn khoảng 84. Hai trang liền trong app 56 giây còn 37–40.
- Đỉnh bộ nhớ của tiến trình khi chỉ đọc một trang: khoảng 1.015 MB còn 700–830 MB. Đo trong cả app với hai trang thì vẫn 1,2–1,3 GB, dao động theo lúc Chrome dọn rác, chưa thấy giảm rõ. Khi trình duyệt báo thiếu bộ nhớ, app tự đọc lại bằng một luồng (đã thử bằng lỗi giả lập). Chưa thử trên iPhone thật.
- Cả luồng qua `wrangler dev`: PDF một trang, nhận dạng, phát có tiếng; mất mạng mở lại vẫn đọc được. Chưa thử Safari hay iPhone thật.

Trang công khai <https://demkiano.demkiano.workers.dev> (28/12/2026): Chrome sạch trên máy Ubuntu của GitHub mở qua HTTPS, tải lại, Tập thử ngay có tiếng (đo mức tín hiệu, không phải tai người), mở tệp MXL phát được, phông tải đủ, không gọi ra máy chủ khác, tệp thiếu trả 404, ngắt mạng mở lại vẫn tập được. Chưa thử điện thoại thật.

Đo trên âm thanh đã render (mục tiêu dưới 15 cent và 20 ms):

- Clarinet Đô4 viết: 233.08 Hz
- Phách: 16 phách, lệch lớn nhất 3 ms
- Xướng âm clarinet-si-giang: 16 nốt, lệch cao độ lớn nhất 0.1 cent (đo 16 nốt đủ dài), lệch mốc vào lớn nhất 3 ms
- Xướng âm nhip-6-8: 21 nốt, lệch cao độ lớn nhất 7.7 cent (đo 21 nốt đủ dài), lệch mốc vào lớn nhất 4 ms
- Xướng âm sao-vao-lai: 27 nốt, lệch cao độ lớn nhất 0.3 cent (đo 27 nốt đủ dài), lệch mốc vào lớn nhất 7 ms
- Xướng âm violin-ngan-dai: 12 nốt, lệch cao độ lớn nhất 0.8 cent (đo 12 nốt đủ dài), lệch mốc vào lớn nhất 6 ms
- Đàn mẫu: 7 nốt, lệch cao độ lớn nhất 0.0 cent (đo 7 nốt đủ dài), lệch mốc vào lớn nhất 2 ms

Nhận dạng tiếng nói (Whisper small) trên clip của Nữ 1 và Nam 1, trước lần chỉnh âm cơ bản 28/12: "1 2 3 4 Đồ Rê Mì Phá Sơn Lê Sơn" (nam, 60), "1, 2, 3, 4, Đồ Rử Mì Phà! Son lê son!" (nữ, 120). Clip nữ ở 60 bị máy bỏ sót chữ Rê.

## Đọc ảnh (Audiveris 5.11.0)
Bài mẫu in ra 300 DPI rồi đọc lại, so từng nốt với bản gốc:

| Bản in | Nốt đúng cả cao độ, chỗ vào, trường độ |
| --- | --- |
| Clarinet, Kiểm tra nhịp, Thuyền nhịp sáu tám, Gió qua đồi | 16/16, 7/7, 21/21, 79/79 |
| Violin | 13/14 |
| Piano hai khuông | 37/42, sót hẳn dòng cuối quá ngắn (app báo sót) |
| Tiết tấu tổng hợp | 15/22, sót số 3 của chùm ba (app khoanh ô) và dòng cuối ngắn (app báo sót) |
| Guitar hợp âm | 11/75, không thấy số 8 nhỏ dưới khóa nên cao hơn một quãng tám; bấm "Hạ quãng 8" để sửa |
| Trống | 0/36, không dùng được (app khoanh mọi ô) |

- Bảy bản in thật lấy từ kho ví dụ của Audiveris đều ra kết quả, 14–27 ô mỗi bài. Chưa so từng nốt với bản gốc.
- Ba ảnh giả lập chụp điện thoại (nghiêng, mờ, bóng đổ, méo góc). Trước khi tự chỉnh nghiêng, một ảnh chỉ còn 2 đến 5 trong khoảng 22 ô; sau khi chỉnh đọc đủ số ô, nhưng 13/22 ô bị nghi sai và phải sửa.
- Thời gian đo cả luồng: 10–28 giây mỗi bài trên máy thử.
- Dịch vụ local chỉ nghe ở 127.0.0.1, từ chối trang web lạ (kiểm Host, Origin, tiêu đề riêng); chế độ Wi-Fi cần mã trên địa chỉ.

## Nhạc số (31/12/2026)
- Bộ đọc tự viết trong `src/importer/nhacso`, chạy trong trình duyệt, 45 KB kèm mạng nhận chữ 23 KB; cách dạy lại ở `tools/nhac-so/README.md`.
- Thước đo là tỉ lệ ô có tổng trường độ khớp số chỉ nhịp. Thước này không bắt được số bị đọc nhầm sang số khác, và bộ đọc cũng dùng nó để chọn giữa vài cách đọc, nên con số có phần lạc quan.
  - 30 trang sách in rõ, 300 DPI: 754/786 ô (96%).
  - 25 ảnh lấy trên mạng, gồm ảnh chụp điện thoại, ảnh nhỏ mờ: 812/941 ô (86%). Một ảnh có hình chìm không đọc được, một ảnh số khoanh tròn đọc sai gần hết.
  - Trang tự soạn `tests/fixtures/omr/nhac-so.png`: đúng mọi số, dấu, nhịp, giọng, cả khi nghiêng và ngả màu.
- 12 ảnh không phải nhạc số (bản khuông năm dòng, ảnh màn hình) đều không bị nhận nhầm.
- Nhạc số được ghi thành giọng Đô trưởng kèm lệnh chuyển âm sang giọng in trên bản, nên 1 luôn là Đồ còn tiếng đàn vẫn đúng giọng.
- Ảnh thử lấy trên mạng không nằm trong kho mã vì có bản quyền.

## Chưa xác minh
- Ảnh chụp bằng điện thoại thật; chế độ Wi-Fi trên điện thoại thật.
- Người dùng nghe bản trước thấy dính chữ. Giọng đã dựng lại, số đo ở `src/voice/NGUON-GIONG.md`; nốt móc kép vẫn khó nghe rõ, chờ nghe lại; cần chú ý Rê và Đô ở nốt cao của giọng nữ.
- iPhone, Android, Safari, Firefox, pedal, tai nghe Bluetooth, khóa màn hình thật.

## Việc tiếp theo
1. Sửa theo góp ý khi nghe và tập thật.
2. Phát hành lên Cloudflare theo `docs/PHAT-HANH.md` rồi kiểm tra địa chỉ thật.
3. D.C./D.S.; công cụ thu giọng trong app.

## Ghi chú kỹ thuật
- `npm audit` báo 4 mục mức trung bình (glob, minimatch trong workbox-build): chỉ dùng lúc dựng app, không có trong bản phát hành.
- `DemKIANO.bat` so dấu nội dung mã nguồn với `ban-dung.txt` để biết có phải dựng lại, và với tiêu đề `x-demkiano-ban` để biết bản đang chạy có cũ. Trình duyệt được mở ở `/mo`, trang này đổi service worker sang bản mới rồi mới vào app.
- `DemKIANO.bat`, `Phat-hanh.bat` phải giữ xuống dòng CRLF (đã khóa trong `.gitattributes`).
- Khóa localStorage vẫn dùng tiền tố `kuvko:` để không mất tùy chọn cũ.
- Audiveris bỏ hẳn ô nó không hiểu khỏi MusicXML, nên ghép ô với ảnh theo số ô khi số lượng lệch (`matchMeasures`).
- Audiveris hỏng khi dòng kẻ nghiêng từ khoảng 3 độ, vì vậy `skewOf` tự đo góc trước.
- OSMD: `drawFromMeasureNumber` lệch một ô khi có ô lấy đà; màn hình duyệt đặt chỉ số ô trực tiếp.
- Đồng hồ duy nhất: `AudioContext.currentTime`; ctx = origin + t/scale trong `src/audio/engine.ts`.
- OSMD phải tắt gộp ô nghỉ, nếu không ánh xạ ô → vị trí vẽ bị lệch.
- Âm cuối của "Sol" được cắt cùng pha với điểm lặp; bỏ bước này thì cao độ lệch hàng chục cent lúc ghép.
- Audiveris 5.11 không xuất MusicXML nếu có trang không có nhạc ("transcription did not complete"), và khi xuất lại nhiều phần thì đặt trùng tên `mvtnull.mxl`. `omr/server.mjs` xuất lại từng cụm trang vào thư mục riêng; `src/importer/merge.ts` nối các phần. Tắt cắt bài theo lề bằng `-constant …indentations=false`.
- Duyệt từng ô trước khi tập không còn bắt buộc, theo yêu cầu người dùng 28/12/2026.
- Mọi giọng: lệch cao độ dưới 5 cent, lệch mốc vào dưới 10 ms trên cả dải đã đo.
