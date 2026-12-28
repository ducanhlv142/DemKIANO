# Tiến độ (28/12/2026)

Bản đầu (mục 1–7 của yêu cầu) chạy được từ nhập tệp tới âm thanh và giao diện. Chưa bắt đầu mục 8.

## Kết quả kiểm thử gần nhất
Môi trường: Linux, Node 22, Chrome for Testing 159 không màn hình. Typecheck và lint sạch, 49/49 unit, 10/10 đo âm thanh, 15/15 luồng trình duyệt.

Đo trên âm thanh đã render (OfflineAudioContext, mục tiêu dưới 15 cent và 20 ms):

- Clarinet Đô4 viết: 233.08 Hz
- Dải nửa cung giọng nam (MIDI 41–69): 32 nốt, lệch cao độ lớn nhất 0.2 cent (đo 32 nốt đủ dài), lệch mốc vào lớn nhất 4 ms
- Dải nửa cung giọng nu (MIDI 53–85): 36 nốt, lệch cao độ lớn nhất 0.1 cent (đo 36 nốt đủ dài), lệch mốc vào lớn nhất 6 ms
- Phách: 16 phách, lệch lớn nhất 3 ms
- Xướng âm clarinet-si-giang: 16 nốt, lệch cao độ lớn nhất 0.0 cent (đo 16 nốt đủ dài), lệch mốc vào lớn nhất 3 ms
- Xướng âm giọng nam ở 120: 7 nốt, lệch cao độ lớn nhất 1.7 cent (đo 7 nốt đủ dài), lệch mốc vào lớn nhất 4 ms
- Xướng âm giọng nam ở 60: 7 nốt, lệch cao độ lớn nhất 0.1 cent (đo 7 nốt đủ dài), lệch mốc vào lớn nhất 4 ms
- Xướng âm giọng nu ở 120: 7 nốt, lệch cao độ lớn nhất 0.7 cent (đo 7 nốt đủ dài), lệch mốc vào lớn nhất 2 ms
- Xướng âm giọng nu ở 60: 7 nốt, lệch cao độ lớn nhất 0.1 cent (đo 7 nốt đủ dài), lệch mốc vào lớn nhất 2 ms
- Xướng âm nhip-6-8: 21 nốt, lệch cao độ lớn nhất 8.2 cent (đo 21 nốt đủ dài), lệch mốc vào lớn nhất 3 ms
- Xướng âm sao-vao-lai: 27 nốt, lệch cao độ lớn nhất 0.1 cent (đo 27 nốt đủ dài), lệch mốc vào lớn nhất 7 ms
- Xướng âm violin-ngan-dai: 12 nốt, lệch cao độ lớn nhất 0.8 cent (đo 12 nốt đủ dài), lệch mốc vào lớn nhất 6 ms
- Đàn mẫu: 7 nốt, lệch cao độ lớn nhất 0.0 cent (đo 7 nốt đủ dài), lệch mốc vào lớn nhất 2 ms

Nhận dạng tiếng nói (Whisper small) trên clip app xuất ra: "1 2 3 4 Đồ Rê Mì Phá Sơn Lê Sơn" (nam, 60), "1, 2, 3, 4, Đồ Rử Mì Phà! Son lê son!" (nữ, 120). Clip nữ ở 60 bị máy bỏ sót chữ Rê.

## Chưa xác minh
- Người thật chưa nghe duyệt giọng; cần chú ý Rê và Đô ở nốt cao của giọng nữ.
- iPhone, Android, Safari, Firefox, pedal, tai nghe Bluetooth, khóa màn hình thật.

## Việc tiếp theo
1. Sửa theo góp ý khi nghe và tập thật.
2. Luồng ảnh/PDF qua Audiveris chạy local (mục 8.1).
3. Ô kết volta, D.C./D.S.; công cụ thu giọng trong app.

## Ghi chú kỹ thuật
- Đồng hồ duy nhất: `AudioContext.currentTime`; ctx = origin + t/scale trong `src/audio/engine.ts`.
- OSMD phải tắt gộp ô nghỉ, nếu không ánh xạ ô → vị trí vẽ bị lệch.
- Âm cuối của "Sol" được cắt cùng pha với điểm lặp; bỏ bước này thì cao độ lệch hàng chục cent lúc ghép.
