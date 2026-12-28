# Nguồn giọng

- **Âm gốc:** giọng máy của Supertonic 3 (Supertone Inc.), tiếng Việt, sáu người nói khác nhau (ba nữ, ba nam; Nữ 1 dùng cả cho giọng đếm). "Giọng trẻ" dựng từ Nữ 3 và "Nam trầm" dựng từ Nam 2 bằng cách co giãn cộng hưởng khoang miệng. Chạy ngoại tuyến qua sherpa-onnx.
- **Giấy phép:** mã Supertonic theo MIT; mô hình theo OpenRAIL-M (cho phép dùng và phân phối kết quả, kèm các hạn chế về mục đích sử dụng gây hại). Bản đầy đủ: https://huggingface.co/supertone-oss-archive/supertonic-3/blob/main/LICENSE. Nên đọc lại giấy phép này trước khi bán sản phẩm.
- **Xử lý:** mỗi âm tiết tách thành phụ âm đầu, nguyên âm ngân, âm cuối; dựng lại bằng WORLD vocoder (pyworld, MIT) ở các cao độ cách nhau 4 bán âm.
- **Đây là giọng tổng hợp bằng máy**, không phải ca sĩ thật.
- **Đã loại:** giọng Piper `vais1000` vì được tinh chỉnh từ giọng Lessac, bộ dữ liệu chỉ cho dùng nghiên cứu; `25hours_single` vì không rõ giấy phép.

| Tệp | Tên trong app | Vùng đã đo (kể cả ±2 bán âm) |
| --- | --- | --- |
| nu, nu2, nu3 | Nữ 1, Nữ 2, Nữ 3 | Fa3 – Đô♯6 |
| tre | Giọng trẻ | Sol3 – Rê♯6 |
| nam, nam2, nam3 | Nam 1, Nam 2, Nam 3 | Fa2 – La4 |
| tram | Nam trầm | La♯1 – Rê4 |
| dem | Giọng đếm một … mười hai | giọng nói |

Âm cơ bản của mỗi nốt được giữ không yếu hơn họa âm mạnh nhất quá khoảng 6 dB (nâng tối đa 12 dB). Trước khi làm vậy, vài nốt như Si và Sol cao của Nữ 3 dễ bị nghe thành cao hơn một quãng tám.

"Kiểm chứng" nghĩa là: đo cao độ, mốc vào, và cho máy nhận dạng tiếng nói (Whisper small) nghe chuỗi Đô Rê Mi Fa Sol La Si ở từng cao độ gốc. Máy thường nhận ra đủ bảy phụ âm đầu theo thứ tự, nhưng hay ghi lệch dấu và nguyên âm (ví dụ "Đó rê mì phá sơn la si"), rõ nhất ở giọng nữ từ Sol4 trở lên. Đây không thay cho tai người.
