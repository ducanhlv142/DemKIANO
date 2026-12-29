# Dựng sách hướng dẫn cho người dùng

Sách là [docs/huong-dan/DemKIANO-huong-dan.pdf](../../docs/huong-dan/DemKIANO-huong-dan.pdf). Khi giao diện đổi, chạy lại để hình khớp với app; vòng đánh dấu tự bám theo vị trí nút. Lời trong sách nằm ở `sach.py`.

Từ thư mục gốc của dự án, chạy app kèm bộ đọc ảnh rồi để nguyên cửa sổ đó:

```powershell
npm ci; npm run build; node scripts/lay-mo-hinh.mjs dist
npx vite preview --port 4173
```

Ở cửa sổ khác:

```powershell
cd tools/huong-dan
$env:CHROME_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
pip install verovio cairosvg segno
python nhac.py                 # trang nhạc minh họa: Khúc hoan ca, đã hết bản quyền
node chup.mjs anh              # chụp phần đọc ảnh
node chup.mjs tap              # chụp phần tập
python sach.py                 # dàn trang
node in.mjs ../../docs/huong-dan/DemKIANO-huong-dan.pdf
```

`in.mjs` in ra khoảng trống còn lại ở cuối mỗi trang; số âm nghĩa là chữ tràn xuống chân trang.
Vòng quanh vạch cam ở trang "Màn hình tập có gì" đặt tay, cần nhìn lại sau khi chụp.
