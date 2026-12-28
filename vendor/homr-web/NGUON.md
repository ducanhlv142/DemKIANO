# homr-web

Bản dựng nguyên trạng của https://github.com/claudiamatosa/homr-web, commit `81e5d14468a20a55d47212c3b76b1cac29e163a3`, bằng `npm ci --ignore-scripts` rồi `node scripts/build.ts`. Mã nguồn đầy đủ nằm ở commit đó. Đã bỏ `node/` và `pdfjs/` vì app không dùng; không sửa dòng mã nào.

- Mã: AGPL-3.0 kèm phép dùng trong app (`LICENSE`, `LICENSE_EXCEPTION.md`). `opencv.js`: OpenCV.js 5.0.0, Apache-2.0.
- Mô hình: homr model weights by the homr contributors, https://github.com/liebharc/homr, CC BY-SA 4.0 (`LICENSE_WEIGHTS.md`). Không nằm trong repo; `scripts/lay-mo-hinh.mjs` tải từ trang phát hành của homr và kiểm SHA-256 theo `models.json`.
- Dữ liệu huấn luyện của mô hình có điều khoản riêng; đọc [LICENSE_FAQ của homr](https://github.com/liebharc/homr/blob/main/LICENSE_FAQ.md) trước khi dùng cho mục đích thương mại.
