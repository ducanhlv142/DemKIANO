# Nguồn giọng

- **Âm gốc:** giọng máy của Supertonic 3 (Supertone Inc.), tiếng Việt, sáu người nói khác nhau (ba nữ, ba nam). "Nữ trầm", "Giọng trẻ" và "Nam trầm" chỉnh thêm bằng cách co giãn cộng hưởng khoang miệng. Chạy ngoại tuyến qua sherpa-onnx.
- **Giấy phép:** mã Supertonic theo MIT; mô hình theo OpenRAIL-M (cho phép dùng và phân phối kết quả, kèm các hạn chế về mục đích sử dụng gây hại). Bản đầy đủ: https://huggingface.co/supertone-oss-archive/supertonic-3/blob/main/LICENSE. Nên đọc lại giấy phép này trước khi bán sản phẩm.
- **Xử lý:** mỗi âm tiết tách thành phụ âm đầu, nguyên âm ngân, âm cuối; dựng lại bằng WORLD vocoder (pyworld, MIT) ở các cao độ cách nhau 4 bán âm.
- **Đây là giọng tổng hợp bằng máy**, không phải ca sĩ thật.
- **Đã loại:** giọng Piper `vais1000` vì được tinh chỉnh từ giọng Lessac, bộ dữ liệu chỉ cho dùng nghiên cứu; `25hours_single` vì không rõ giấy phép.

| Tệp | Tên trong app | Vùng đã đo (kể cả ±2 bán âm) |
| --- | --- | --- |
| nu | Nữ 1 | Fa3 – Đô♯6 |
| nu2 | Nữ trầm (cộng hưởng ×0,9) | Đô♯3 – La5 |
| tre | Giọng trẻ (cộng hưởng ×1,22) | Sol3 – Rê♯6 |
| nam, nam3 | Nam 1, Nam 2 | Fa2 – La4 |
| tram | Nam trầm (cộng hưởng ×0,86) | La♯1 – Rê4 |
| dem, dem_nam | Giọng đếm nữ, nam: một … mười hai | giọng nói |

Âm cơ bản của mỗi nốt được giữ không yếu hơn họa âm mạnh nhất quá khoảng 6 dB (nâng tối đa 12 dB). Trước khi làm vậy, vài nốt cao dễ bị nghe thành cao hơn một quãng tám.

"Kiểm chứng" nghĩa là: đo cao độ, mốc vào, và cho máy nhận dạng tiếng nói (Whisper small) nghe chuỗi Đô Rê Mi Fa Sol La Si ở từng cao độ gốc. Máy thường nhận ra đủ bảy phụ âm đầu theo thứ tự, nhưng hay ghi lệch dấu và nguyên âm (ví dụ "Đó rê mì phá sơn la si"), rõ nhất ở giọng nữ từ Sol4 trở lên. Đây không thay cho tai người.

28/12/2026, người dùng nghe thật và báo "dính chữ". Đo lại bằng hai máy nhận dạng trên chuỗi sáu tên nốt ngẫu nhiên: hát ở La4–Sol♯5 khó nghe ra chữ hơn hẳn so với La3–Sol♯4, và phụ âm đầu trước đây bị cắt còn 15–70 ms. Bản này giữ phụ âm và 120 ms đầu nguyên âm gần với âm gốc hơn, và app dời dòng hát theo quãng tám cho vừa giọng (đổi được trong Tùy chỉnh). Tỉ lệ nhận đúng tên nốt ở nốt dài 0,375 giây của giọng nữ từ 29–60% lên 58–60% (hai máy); ở nốt 0,19 giây chưa cải thiện, còn 15–40%. Cần người dùng nghe lại.

## Ba giọng từ bản thu

Jennifer, Chengu và Katy được dựng bằng tools/voice/build_recordings.py. Các giọng này giữ phụ âm đã cắt từ bản thu rồi dùng WORLD chỉnh cao độ phần nguyên âm ngân. Si ghép từ S của So và nguyên âm của Ti, Sol dùng âm So. Tiếng đếm vẫn là giọng tổng hợp. Nguồn mẫu, thay đổi và giấy phép nằm trong [NOTICE](../../public/voices/NOTICE.txt).
