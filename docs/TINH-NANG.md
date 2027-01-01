# Tính năng và mức kiểm chứng

## Trạng thái tính năng

**Đã kiểm chứng** nghĩa là có kiểm thử tự động hoặc phép đo chạy thật trên Chrome máy tính, không phải trên điện thoại thật.

| Tính năng | Trạng thái |
| --- | --- |
| Nhập .musicxml, .xml, .mxl; từ chối tệp hỏng, ENTITY, đường dẫn ngoài, bom nén | Đã kiểm chứng |
| Tập thử ngay, chọn đoạn, lặp, đếm 0/1/2 ô, đổi tốc độ giữa nốt ngân, phát từ ô bất kỳ | Đã kiểm chứng |
| Dẫn nhịp cố định; nghe mẫu rồi tự chơi; 50 vòng không trôi | Đã kiểm chứng |
| Cao độ và mốc vào của 9 giọng xướng âm | Đã kiểm chứng bằng phép đo |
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
| Đọc nhạc số (1 2 3) từ ảnh và PDF bản in, tự phân biệt với nhạc nốt, không cần tải mô hình | Đã kiểm chứng trên trang tự soạn; bản in thật đo trong `STATUS.md`. Chưa đọc được bản viết tay, số khoanh tròn; hai bè và nốt láy còn hay sai |
| Đọc nốt theo Đồ Rê Mi (mặc định) hoặc theo số 1 2 3 với mọi bài | Đã kiểm chứng. Khi chọn số, màn hình hiện số, giọng hát đọc 1 là Đồ; chưa có giọng đọc "một, hai, ba" |
| Pedal, tai nghe Bluetooth | Chưa xác minh |
| Ô kết thay đổi (volta) | Có; kể cả khi máy đọc sót số lần hoặc vạch đóng |
| D.C./D.S./Coda | Chưa làm; app cảnh báo số ô trước khi phát |
| Gợi ý sửa trường độ | Giữ nguyên kết quả nhận dạng cho tới khi người tập chọn áp dụng ở từng ô. Có thể hoàn tác trước khi lưu |
| Chọn nhạc cụ trước khi nhập | Lưu trên thiết bị, ưu tiên bè phù hợp. Chọn Theo bản nhạc để quay lại cách đọc theo tệp. |
| Đàn tranh, đàn tỳ bà | Dây gảy tổng hợp. Đàn tranh hỗ trợ ngón Á có cặp glissando và dây phù hợp. Chưa có rung, nhấn, vê. |
| Nốt láy, tremolo, fermata | Chưa làm; có ghi chú trong Tùy chỉnh |
| Thu giọng trong app, MIDI, micro, chấm điểm, bản viết tay, TAB | Chưa làm |

## Giới hạn cần biết

- Đã thử trên Chrome cho Linux với kích thước màn hình giả lập. Chưa thử iPhone, iPad, Android, Safari hay Firefox thật.
- Độ trễ thật tùy thiết bị. Các số đo mốc âm là đo ngoại tuyến, không phải độ trễ ra loa.
- Màn hình thấp với bản piano hai khuông: nếu hai hệ thống khuông không vừa, app cuộn từ nửa sau ô cuối dòng. Có thể khóa cuộn hoặc thu nhỏ khuông.
- Khi chọn một đoạn cắt ngang vùng nhắc lại, đoạn đó chỉ chơi một lượt và app báo trước.
- Ảnh: app tự xoay nghiêng nhưng chưa nắn được trang cong hoặc chụp chéo góc. Kết quả nhận dạng tùy bản in, xem bảng đo trong `STATUS.md`. Nên xem lại các ô app báo nghi sai.

## Tự kiểm tra trong 3 phút

1. **Một dòng (1 phút).** Mở app, bấm **Tập thử ngay**. App mở bài *Gió qua đồi*, ô 9–12. Bạn sẽ nghe một ô đếm, một lượt mẫu có giọng hát, một ô đếm nữa, rồi tới lượt mình. Trong ô 10–11 phách vẫn gõ, dải trên cùng đếm lùi số phách và hiện nốt vào lại (Rê5), sang ô 11 dải đổi vàng "Chuẩn bị". Lượt mới tự bắt đầu, không phải chạm máy.
2. **Hai khuông (1 phút).** Chạm tên bài → *Hai khuông trò chuyện*. Tùy chỉnh → Phần tập → Khuông → *Khuông trên*, rồi Cách tập → *Mẫu rồi tập*. Tới lượt bạn, chỉ còn khuông dưới làm đệm.
3. **Tiết tấu (1 phút).** Chạm tên bài → *Trống cơ bản*. Giọng đếm suốt đoạn, không có Đô Rê Mi. Sau đó thử *Thuyền nhịp sáu tám*: hai phách lớn mỗi ô; bật Cách tập → "Gõ chia đôi phách" để nghe ba móc đơn.

Muốn so và chọn giọng: Âm thanh → *Giọng xướng âm*, hoặc mở các tệp trong `clips/` của dự án.
