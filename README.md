![KUVKO](docs/brand/kuvko-logo-horizontal-auto.svg)

# DemKIANO

Chụp bản nhạc giấy, app đọc nốt, đếm nhịp, hát tên nốt và chơi mẫu để bạn tập theo. Chạy ngay trong trình duyệt của điện thoại hoặc máy tính, miễn phí, không cần tài khoản. Bản nhạc nằm trên máy bạn, không gửi đi đâu.

**[Mở DemKIANO](https://demkiano.demkiano.workers.dev)** · **[Sách hướng dẫn cho người mới (PDF, 18 trang, chữ to, có hình)](docs/huong-dan/DemKIANO-huong-dan.pdf)**

| Đưa bản nhạc vào | Đọc xong là tập được | Tập theo nhạc |
| --- | --- | --- |
| <img src="docs/huong-dan/1-man-hinh-dau.jpg" width="240" alt="Màn hình đầu, có nút Ảnh hoặc PDF"> | <img src="docs/huong-dan/2-doc-xong.jpg" width="240" alt="App báo đã đọc xong 16 ô nhạc"> | <img src="docs/huong-dan/3-dang-tap.jpg" width="240" alt="Màn hình tập hiện tên nốt Fa4 và vạch chạy trên khuông nhạc"> |

## Đưa bản nhạc vào

1. Ở màn hình đầu, chạm **Ảnh hoặc PDF**, rồi chụp bản nhạc hoặc chọn tệp có sẵn. Nhạc nốt hay nhạc số (1 2 3) đều được, app tự nhận ra. Để tờ nhạc phẳng, đủ sáng, chụp thẳng và lấy trọn trang.
2. Có nhiều trang thì chạm **Thêm trang**. Xong thì chạm **Nhận dạng**.
3. Đọc xong, chạm nút tròn lớn để tập. Bài được tự lưu trên máy, lần sau mở lại ở mục **Bài của bạn**.

Lần đầu app tải thêm khoảng 175 MB nên hãy dùng Wi-Fi. Mỗi trang thường mất nửa phút đến một phút rưỡi, trong lúc đó đừng khóa màn hình. App đọc được bản in, chưa đọc được bản viết tay, trống và TAB. Với ảnh mờ, app tự tăng tương phản khi cần và giữ ảnh đối chiếu. Khi thấy cảnh báo, chạm **Xem và sửa** để so với bản in. Gợi ý sửa trường độ chỉ có hiệu lực khi bạn chọn **Áp dụng cho ô này**. Nếu máy bỏ sót nốt, hãy thêm nốt thiếu thay vì kéo dài nốt bên cạnh.

Có sẵn tệp nhạc từ MuseScore hay phần mềm khác thì chạm **Tệp MusicXML** (.musicxml, .xml, .mxl). Khi mở bài, bấm **Cách tập** để đổi giữa dẫn nhịp và nghe mẫu rồi tập.

Ngay trên màn hình đầu, bạn có thể chọn một bài đã lưu hoặc một bài mẫu trong ô **Bài nhạc**.

- **Chơi theo yêu cầu** mở bảng tốc độ. Bấm **Xong**, chọn **Đoạn** nếu cần rồi bấm **Phát**.
- **Chơi theo mẫu** bắt đầu lượt nghe mẫu rồi chuyển sang lượt bạn chơi.
- **Tập tiếp** mở lại bài gần nhất với đoạn và tốc độ đã lưu.

## Tập

- **Đoạn:** chọn vài ô để tập đi tập lại.
- **Tốc độ:** chọn từ 0.25x đến 2x, chậm lại khi bài khó, nhanh lên khi đã quen.
- **Cách tập:** *Dẫn nhịp* để chơi cùng app từ đầu tới cuối, *Mẫu rồi tập* để nghe một lượt rồi tới mình.
- **Âm thanh:** chỉnh to nhỏ hoặc tắt riêng từng tiếng, chọn trong 9 giọng (6 tổng hợp, 3 từ bản thu). Với bài có nhiều bè, chọn **Chỉ giọng chính**, **Chỉ giọng bè** hoặc **Cả hai**. Chọn riêng người hát và dòng nốt cho bè phụ. Thử bài **Hai khuông trò chuyện**. Khi nghe mẫu rồi tập, bè phụ vẫn hát ở lượt bạn chơi.
- **Tùy chỉnh** (góc trên bên phải): nhạc cụ, cỡ khuông nhạc, sáu kiểu sân khấu, bàn phím và pedal.

App dùng được với piano, guitar, violin, sáo, clarinet, trống, đàn tranh, đàn tỳ bà và giọng hát. Đã mở app một lần khi có mạng thì sau đó mất mạng vẫn tập được.

## Chạy trên máy Windows

Tải [`DemKIANO.bat`](DemKIANO.bat) rồi bấm đúp. Tệp này tự tải những thứ cần dùng, kể cả bộ đọc ảnh và PDF, rồi mở app trong trình duyệt. Không cần quyền quản trị. Lần sau bấm đúp là mở, có bản mới thì tự cập nhật. Đóng cửa sổ đen là tắt app.

Windows có thể hiện "Windows protected your PC" với tệp tải từ mạng: bấm **More info**, rồi **Run anyway**. Mọi thứ nằm trong `%LOCALAPPDATA%\DemKIANO` (hoặc `C:\ProgramData\DemKIANO` khi tên người dùng Windows có dấu); xóa thư mục đó là gỡ sạch.

## Điều nên biết trước

- App mới được thử trên Chrome máy tính, với màn hình điện thoại giả lập. Chưa thử trên iPhone, iPad, Android hay Safari thật.
- Đọc ảnh cần hơn 1 GB bộ nhớ đang trống (RAM, không phải ổ đĩa). Máy báo thiếu thì đóng bớt tab và app khác, rồi đọc từng trang một.
- Bản nhạc có D.C., D.S. hoặc Coda chưa chạy đúng thứ tự; app báo trước số ô.
- Trình duyệt có thể tự dọn dữ liệu khi máy đầy, nên hãy giữ bản nhạc gốc.

Danh sách đầy đủ, kèm phần nào đã kiểm chứng: [docs/TINH-NANG.md](docs/TINH-NANG.md).

## Dành cho người làm phần mềm

```powershell
npm ci
npm run dev    # http://localhost:5173
```

- [docs/PHAT-TRIEN.md](docs/PHAT-TRIEN.md): chạy từ mã nguồn, đọc ảnh bằng Audiveris, kiểm thử, cấu trúc mã
- [docs/PHAT-HANH.md](docs/PHAT-HANH.md): đưa lên địa chỉ công khai
- [STATUS.md](STATUS.md): tiến độ và kết quả đo
- [tools/huong-dan](tools/huong-dan/README.md): dựng lại sách hướng dẫn khi giao diện đổi

## Giấy phép thành phần

`vendor/homr-web` là phần mềm của người khác, giấy phép AGPL-3.0 kèm phép dùng trong app, nguồn và mô hình ghi ở [vendor/homr-web/NGUON.md](vendor/homr-web/NGUON.md); ONNX Runtime Web (MIT), OpenCV.js (Apache-2.0). Mã nguồn dùng React, Vite, fflate (MIT), Workbox (MIT), OpenSheetMusicDisplay (BSD-3-Clause), PDF.js (Apache-2.0). Phông chữ Lora và Be Vietnam Pro (SIL OFL 1.1, giấy phép kèm trong `src/ui/stage/fonts`). Logo KUVKO lấy từ kho kuvko-brand v1.1.0. Audiveris (AGPL-3.0) do người dùng tự cài, chạy thành tiến trình riêng và không nằm trong gói này; nếu sau này muốn phát hành kèm Audiveris thì phải tuân thủ AGPL cho phần đó. Các bài mẫu tự viết, CC0. Nguồn giọng: `src/voice/NGUON-GIONG.md`.
