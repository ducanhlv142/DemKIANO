# Đưa DemKIANO lên địa chỉ công khai

Địa chỉ đang dùng: <https://demkiano.demkiano.workers.dev> (phát hành lần đầu 28/12/2026).

DemKIANO chỉ gồm tệp tĩnh nên dùng Cloudflare Workers Static Assets. Theo [tài liệu của Cloudflare](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), lượt tải tệp tĩnh được miễn phí và không giới hạn số lượt. Không cần tên miền hay thẻ thanh toán. Không có tự phát hành khi đẩy mã lên GitHub.

## Cách ngắn nhất (Windows)

1. Bấm đúp `DemKIANO.bat` ít nhất một lần.
2. Bấm đúp `Phat-hanh.bat`. Lần đầu, cửa sổ hiện một mã ngắn và trình duyệt mở trang của Cloudflare. Đăng nhập nếu được hỏi, so mã trên trang với mã trong cửa sổ, giống nhau thì đồng ý. Mã chỉ dùng được vài phút; quá giờ thì bấm đúp lại tệp.
3. Nếu tài khoản chưa có tên miền con `workers.dev`, cửa sổ sẽ hỏi; gõ một tên ngắn. Tên này nằm trong địa chỉ công khai, đừng dùng thông tin riêng.
4. Địa chỉ `https://demkiano.<tên-của-bạn>.workers.dev` hiện ở cuối. Các lần sau giữ nguyên địa chỉ.
5. Ngay sau lần đầu, trình duyệt có thể báo `ERR_SSL_VERSION_OR_CIPHER_MISMATCH` vì Cloudflare còn đang cấp chứng chỉ cho tên miền con mới. Chờ vài phút rồi tải lại; không cần phát hành lại.

Trang báo "Wrangler login failed" với dòng "No CSRF value available" là lỗi của cách đăng nhập cũ. Lấy bản `DemKIANO.bat` mới rồi bấm lại; nếu vẫn lỗi, đăng nhập sẵn ở <https://dash.cloudflare.com> trong cùng trình duyệt.

Không gửi mật khẩu hay token của Cloudflare cho ai, kể cả trong chat.

## Bằng PowerShell

```powershell
npm ci
npm run build
node scripts/lay-mo-hinh.mjs dist   # bộ đọc ảnh và PDF, khoảng 175 MB
npx wrangler@4.177.0 login --device
npx wrangler@4.177.0 deploy
```

## Kiểm tra sau khi phát hành

```powershell
$u = "https://demkiano.demkiano.workers.dev"
curl.exe -sI "$u/"                      # 200, text/html, max-age=0, must-revalidate
curl.exe -sI "$u/sw.js"                 # 200, text/javascript, max-age=0
curl.exe -sI "$u/manifest.webmanifest"  # 200, application/manifest+json
curl.exe -sI "$u/khong-co.js"           # 404, không được là 200
```

Hoặc vào tab Actions trên GitHub, chạy **Kiểm tra trang công khai**: Chrome sạch mở trang, phát tiếng, mở một tệp MusicXML và thử lại khi mất mạng.

Rồi mở bằng cửa sổ ẩn danh: bấm **Tập thử ngay**, nghe được tiếng; chờ dòng "Sẵn sàng tập ngoại tuyến"; ngắt mạng, mở lại trang và tập được.

## Ra bản mới

Sửa `version` trong `package.json`, chạy `npm run check`, rồi phát hành như trên. Người đang tập không bị ngắt; khi họ dừng, app hỏi **Cập nhật** hoặc **Để sau**. Bài đã lưu giữ nguyên vì nằm riêng trong IndexedDB.

## Quay lại bản trước

```powershell
npx wrangler@4.177.0 deployments list
npx wrangler@4.177.0 rollback
```

Gỡ hẳn trang: `npx wrangler@4.177.0 delete`.

## Tệp liên quan

- `scripts/lay-mo-hinh.mjs`: lấy mô hình của homr, kiểm SHA-256, cắt nhỏ vào `dist/doc-nhac`. Bỏ bước này thì trang vẫn chạy nhưng không đọc được ảnh và PDF.
- `wrangler.jsonc`: tên dự án, thư mục `dist`, tệp thiếu trả 404.
- `public/_headers`: tệp có mã nội dung trong tên giữ lâu dài, trang và `sw.js` luôn hỏi lại; chặn kết nối ra máy chủ khác.
