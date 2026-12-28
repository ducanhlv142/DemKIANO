# Nguồn giọng

- **Âm gốc:** giọng máy của Supertonic 3 (Supertone Inc.), tiếng Việt, giọng số 3 (nữ, dùng cả cho giọng đếm) và số 5 (nam). Chạy ngoại tuyến qua sherpa-onnx.
- **Giấy phép:** mã Supertonic theo MIT; mô hình theo OpenRAIL-M (cho phép dùng và phân phối kết quả, kèm các hạn chế về mục đích sử dụng gây hại). Bản đầy đủ: https://huggingface.co/supertone-oss-archive/supertonic-3/blob/main/LICENSE. Nên đọc lại giấy phép này trước khi bán sản phẩm.
- **Xử lý:** mỗi âm tiết tách thành phụ âm đầu, nguyên âm ngân, âm cuối; dựng lại bằng WORLD vocoder (pyworld, MIT) ở các cao độ cách nhau 4 bán âm.
- **Đây là giọng tổng hợp bằng máy**, không phải ca sĩ thật.
- **Đã loại:** giọng Piper `vais1000` vì được tinh chỉnh từ giọng Lessac, bộ dữ liệu chỉ cho dùng nghiên cứu; `25hours_single` vì không rõ giấy phép.

| Tệp | Nội dung | Vùng đã kiểm chứng (kể cả ±2 bán âm) |
| --- | --- | --- |
| nu.bin / nu.json | 7 âm tiết, 8 cao độ | Fa3 – Đô♯6 |
| nam.bin / nam.json | 7 âm tiết, 7 cao độ | Fa2 – La4 |
| dem.bin / dem.json | một … mười hai | giọng nói, không theo cao độ |

"Kiểm chứng" nghĩa là: đo cao độ, mốc vào, và cho máy nhận dạng tiếng nói (Whisper small) nghe chuỗi Đô Rê Mi Fa Sol La Si ở từng cao độ gốc. Máy thường nhận ra đủ bảy phụ âm đầu theo thứ tự, nhưng hay ghi lệch dấu và nguyên âm (ví dụ "Đó rê mì phá sơn la si"), rõ nhất ở giọng nữ từ Sol4 trở lên. Đây không thay cho tai người.
