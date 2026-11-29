# EatTwoSave – Checklist 20 việc trước khi launch

> Nguồn: video "Claude ơi, mình sắp launch… làm giúp mình 20 việc này" (@ghuypham.dev), đã chuyển sang stack của EatTwoSave (Cloudflare Workers + D1 + R2 + Better Auth + SePay).
> **Cách dùng (lời khuyên quan trọng nhất của video):** không dán cả danh sách vào một prompt dài vì Claude sẽ bỏ sót. Làm **từng mục một**: Claude làm → chạy phần "Cách kiểm" → đánh dấu `[x]` và ghi bằng chứng (tên test, lệnh, ảnh chụp) ở cột cuối.
> Mã `L-xx` dùng trong tên test giống như `BR-xx`.

## A. Bí mật và phân quyền

| # | Việc | Áp vào EatTwoSave | Cách kiểm | Xong |
|---|---|---|---|---|
| L-01 | Để key bí mật trong biến môi trường phía server | `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET`, `SEPAY_WEBHOOK_API_KEY` chỉ nằm trong `.dev.vars` (local) và `wrangler secret` (production). Không có key nào trong code client. | Build rồi tìm trong thư mục build: `grep -r "SEPAY\|CLIENT_SECRET\|sk-" <thư mục build client>` không ra kết quả | [ ] |
| L-02 | Thêm `.env` vào `.gitignore` | `.gitignore` có `.env*`, `.dev.vars*`, `*.secrets.json`, `.wrangler/` | `git check-ignore .dev.vars eat2save.secrets.json` in ra cả hai; `git log -p | grep -i secret` sạch | [ ] |
| L-03 | Bật Row Level Security cho mọi bảng | D1 **không có RLS**, nên thay bằng: mọi truy vấn dữ liệu của quán/khách đi qua lớp `src/lib/data/` bắt buộc truyền người đang đăng nhập và tự lọc theo `merchant_id` / `user_id`. Cấm gọi DB trực tiếp từ route. | Test `L-03`: quán A không đọc/sửa được deal, đơn, doanh thu của quán B; khách X không xem được đơn của khách Y (trả 404) | [ ] |
| L-04 | Kiểm tra quyền ở server, không chỉ ẩn nút | Mọi API của quán/admin kiểm vai trò ở server (BR-01, BR-02). Gọi thẳng API bằng tài khoản khách phải bị từ chối dù giao diện không hiện nút. | Test `L-04`: khách gọi `POST /api/merchant/deals`, `POST /api/admin/...` ⇒ 403 | [ ] |

## B. Chặn lạm dụng

| # | Việc | Áp vào EatTwoSave | Cách kiểm | Xong |
|---|---|---|---|---|
| L-05 | Giới hạn tần suất (rate limit) cho đăng nhập và API tốn kém | Đăng nhập/đăng ký/quên mật khẩu 5 lần/phút/IP (BR-04); tạo đơn 10 lần/phút/người; upload ảnh 20 lần/giờ/quán. Dùng Rate Limiting binding của Workers hoặc bảng đếm trong D1. | Test `L-05`: lần thứ 6 trong 1 phút ⇒ 429 | [ ] |
| L-06 | Đặt hạn mức chi tiêu cho tài khoản trả phí | App hiện **không gọi AI**, nên áp cho các tài khoản tính tiền: bật thông báo ngân sách/usage trong Cloudflare Billing (Workers, R2, Email), theo dõi hạn mức giao dịch của gói SePay. Nếu sau này thêm AI thì đặt hạn mức tháng ngay khi tạo key. | Ảnh chụp màn hình cài đặt thông báo ngân sách | [ ] |
| L-07 | Validate mọi input ở server | Dùng schema (Zod) cho mọi API và form: số lượng 1–3, giá là số nguyên dương, khung giờ hợp lệ, độ dài chuỗi, email, SĐT. Sai ⇒ 400 với thông báo tiếng Việt. | Test `L-07`: gửi số lượng `-1`, `"abc"`, giá `1e9`, chuỗi 10.000 ký tự ⇒ 400 | [ ] |
| L-08 | Dùng truy vấn có tham số, chặn SQL injection | Chỉ dùng Drizzle hoặc `prepare(...).bind(...)`. Cấm nối chuỗi vào SQL. | Test `L-08`: tìm kiếm/lọc với `' OR 1=1 --` không trả thêm dữ liệu; `grep -rn "sql.raw\|\`SELECT.*\${" src` không có kết quả nguy hiểm | [ ] |

## C. Đăng nhập và dữ liệu nhạy cảm

| # | Việc | Áp vào EatTwoSave | Cách kiểm | Xong |
|---|---|---|---|---|
| L-09 | Bật HTTPS | Workers + custom domain tự có HTTPS; bật thêm **Always Use HTTPS** và **HSTS** trong dashboard Cloudflare. | `curl -I http://<domain>` ⇒ 301 sang https; header `strict-transport-security` có mặt | [ ] |
| L-10 | Cookie đăng nhập `HttpOnly` + `Secure` | Cấu hình Better Auth: cookie phiên `HttpOnly`, `Secure`, `SameSite=Lax`. | DevTools → Application → Cookies: cột HttpOnly và Secure đều tích | [ ] |
| L-11 | Hash mật khẩu bằng bcrypt hoặc argon2 | Better Auth mặc định băm mật khẩu bằng **scrypt** (cùng nhóm thuật toán chậm, an toàn như bcrypt/argon2), giữ nguyên, không tự viết lại. Không bao giờ lưu/ghi log mật khẩu gốc. | Xem bảng `account` trong D1: cột mật khẩu là chuỗi băm, không phải mật khẩu gốc | [ ] |
| L-12 | Giới hạn kích thước và loại file upload | BR-32: chỉ JPEG/PNG/WebP, tối đa 2 MB, kiểm theo nội dung file (magic bytes), tên file do server sinh. | Test `L-12`: file `.exe` đổi đuôi `.png` ⇒ bị từ chối; ảnh 3 MB ⇒ bị từ chối | [ ] |
| L-13 | Xóa các dòng log chứa dữ liệu người dùng | Không ghi log email, SĐT, số tài khoản ngân hàng, mã lấy hàng, nội dung webhook SePay. Viết hàm `logSafe()` tự che các trường này. | Test `L-13`: `logSafe({email:"a@b.vn", phone:"0912345678"})` ra `a***@b.vn`, `091****678`; `grep -rn "console.log" src` chỉ còn qua `logSafe` | [ ] |

## D. Vận hành

| # | Việc | Áp vào EatTwoSave | Cách kiểm | Xong |
|---|---|---|---|---|
| L-14 | Cập nhật thư viện có lỗ hổng | Chạy `npm audit`, sửa hết mức high/critical. | `npm audit --audit-level=high` báo 0 lỗ hổng | [ ] |
| L-15 | Bật sao lưu database tự động | D1 có **Time Travel** (khôi phục về thời điểm bất kỳ trong khoảng lưu giữ). Thêm Cron hằng ngày `wrangler d1 export` / export ra R2 làm bản sao thứ hai. | Bản export mới nhất có trong R2 | [ ] |
| L-16 | Thử khôi phục một bản sao lưu | Khôi phục bản export vào **một D1 thử nghiệm riêng** (không đè lên DB thật) và mở app trỏ vào DB đó. | Ghi lại ngày diễn tập và số đơn khớp với bản gốc | [ ] |
| L-17 | Cài Sentry để theo dõi lỗi | Dùng `@sentry/cloudflare` (hoặc ít nhất bật Workers Observability). Tắt gửi dữ liệu cá nhân (`sendDefaultPii: false`). | Ném thử một lỗi ở route `/api/debug-sentry` (chỉ bật cho admin) ⇒ thấy issue trên Sentry | [ ] |

## E. Trợ năng (accessibility)

| # | Việc | Áp vào EatTwoSave | Cách kiểm | Xong |
|---|---|---|---|---|
| L-18 | Thêm `alt` cho ảnh | Ảnh món, ảnh quán có `alt` mô tả (vd "Combo M tiệm bánh An An: 2 bánh mì, 1 bánh ngọt"); ảnh trang trí `alt=""`. | Lighthouse Accessibility không báo lỗi "image-alt" | [ ] |
| L-19 | Sửa độ tương phản màu | Chữ thường đạt tỉ lệ ≥ 4.5:1 (chữ lớn ≥ 3:1), đặc biệt chữ giá giảm và nút trên nền xanh. | Lighthouse / axe không báo lỗi "color-contrast" | [ ] |
| L-20 | Cho dùng được bằng bàn phím | Đi hết luồng đặt đơn và luồng quán xác nhận lấy hàng chỉ bằng Tab/Enter; có viền focus nhìn thấy được; modal QR giữ focus và đóng bằng Esc. | Tự thử bằng bàn phím + Lighthouse Accessibility ≥ 90 | [ ] |

## Kết quả

- [ ] Cả 20 mục đã `[x]` và có bằng chứng
- [ ] `npm test` xanh (gồm cả test `BR-xx` và `L-xx`)
- [ ] Lighthouse mobile: Accessibility ≥ 90, Best Practices ≥ 90
