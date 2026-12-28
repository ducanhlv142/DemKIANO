# Dựng lại hoặc thay giọng xướng âm

Muốn dùng giọng của bạn, thu 7 tệp WAV mono, mỗi tệp một âm tiết, ngân đều khoảng 1 giây ở cao độ thoải mái, phòng yên tĩnh:

`toi_do.wav` (Đô), `toi_re.wav` (Rê), `toi_mi.wav` (Mi), `toi_fa.wav` (Fa), `toi_sol.wav` (Sol), `toi_la.wav` (La), `toi_si.wav` (Si)

Rồi chạy trong thư mục này (Python 3.10+):

```powershell
pip install numpy scipy soundfile pyworld "setuptools<80"
# tham số: thư mục WAV, tiền tố, mã giọng (nu hoặc nam), MIDI thấp nhất, MIDI cao nhất, nơi ghi
python build_voice.py D:\giong toi_ nu 55 83 ..\..\src\voice
```

Chạy lại `npm run build` và `npm run e2e` để đo cao độ và mốc vào. Giọng máy hiện tại dựng từ `wav/` với `nu_` (55–83) và `nam_` (43–67).

Các tệp `tts.py`, `sinh_am_tiet.py`, `sinh_giong_dem.py`, `nhan_dang.py`, `kiem_tra_giong.py` là script đã dùng để tạo âm gốc và nhờ máy nhận dạng nghe lại; chúng cần `sherpa-onnx` và mô hình tải về thư mục `x/`.
