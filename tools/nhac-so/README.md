# Bộ nhận chữ cho nhạc số

`hoc-chu.py` dạy một mạng nhỏ (ba lớp tích chập) nhận các chữ 0–9, X, A–G, dấu hóa, ngoặc và dấu bằng. Dữ liệu dạy là chữ vẽ từ phông rồi làm mờ, nghiêng, dính nét; không dùng bản nhạc của ai.

```
pip install torch pillow numpy
python hoc-chu.py thư-mục-phông chu.json
```

- Phông: các gói `@fontsource` trên npm (giấy phép OFL hoặc Apache) và Noto SC, đổi sang .ttf. Phông không nằm trong kho mã và không đi theo app.
- Kết quả được chép vào `src/importer/nhacso/chu.ts` (`KIEU` là nhãn, `LOP` là trọng số 8 bit).
- `ve-mau.py` vẽ lại trang thử tự soạn: `python ve-mau.py DejaVuSans.ttf ../../tests/fixtures/omr/nhac-so.png`

Các bước đọc trang nằm ở `src/importer/nhacso/read.ts`; đổi sang MusicXML ở `toXml.ts`.
