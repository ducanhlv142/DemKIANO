# homr-web

Bản dựng có sửa của https://github.com/claudiamatosa/homr-web, commit `81e5d14468a20a55d47212c3b76b1cac29e163a3`, bằng `npm ci --ignore-scripts` rồi `node scripts/build.ts`. Đã bỏ `node/` và `pdfjs/` vì app không dùng. Mã nguồn đầy đủ là commit đó cộng [thay-doi.patch](thay-doi.patch) (`git apply thay-doi.patch`), sửa ngày 29/12/2026 cho DemKIANO:

- Bộ giải mã đọc cả khuông trong một lượt gọi, nên bộ nhớ đệm khoảng 42 MB mỗi ký hiệu không còn chép qua JavaScript.
- Mở từng mô hình lúc cần, bỏ ngay khi xong (`lazy`), để các mô hình lớn không cùng nằm trong bộ nhớ.
- Ô ảnh trống một màu chỉ tính một lần; máy trên 8 nhân được dùng quá 4 luồng.

Mô hình `decoder` cũng được sửa: mạng từng bước của homr giữ nguyên trọng số và phép tính, bọc trong một vòng `Loop` của ONNX bằng `tools/mo-hinh/giai-ma-ca-khuong.py`. `decoder-cong-thuc.json` (tạo bằng `tools/mo-hinh/cong-thuc.py`) ghi cách dựng nó từ tệp gốc; bản sửa giữ giấy phép CC BY-SA 4.0.

- Mã: AGPL-3.0 kèm phép dùng trong app (`LICENSE`, `LICENSE_EXCEPTION.md`). `opencv.js`: OpenCV.js 5.0.0, Apache-2.0.
- Mô hình: homr model weights by the homr contributors, https://github.com/liebharc/homr, CC BY-SA 4.0 (`LICENSE_WEIGHTS.md`). Không nằm trong repo; `scripts/lay-mo-hinh.mjs` tải từ trang phát hành của homr và kiểm SHA-256 theo `models.json`.
- Dữ liệu huấn luyện của mô hình có điều khoản riêng; đọc [LICENSE_FAQ của homr](https://github.com/liebharc/homr/blob/main/LICENSE_FAQ.md) trước khi dùng cho mục đích thương mại.
