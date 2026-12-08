# Eat2Save – hướng dẫn cho Claude Code

Đọc `SPEC.md` (và `LAUNCH_CHECKLIST.md` khi làm phần bảo mật / vận hành / trợ năng) trước khi làm bất cứ việc gì. SPEC.md là nguồn sự thật về nghiệp vụ; nếu code và SPEC mâu thuẫn, hỏi lại tôi, không tự đoán. Mục nào trong SPEC ghi `[MỞ]` thì phải hỏi tôi trước khi code phần đó.

## Stack
- Next.js App Router chạy bằng **vinext** trên **Cloudflare Workers** (dùng skill `cloudflare:nextjs-on-cloudflare`)
- **D1** cho database, truy vấn qua Drizzle ORM, migration bằng `wrangler d1 migrations`
- **Better Auth** cho đăng nhập (dùng skill `better-auth-best-practices`)
- **Cloudflare Email Sending** (dùng skill `cloudflare:cloudflare-email-service`)
- **R2** cho ảnh, **SePay** cho VietQR + webhook, **Cron Triggers** cho việc định kỳ
- TypeScript strict, Tailwind CSS, Vitest cho test

Kiến thức của bạn về vinext, D1, Email Sending có thể đã cũ: luôn tra skill / tài liệu Cloudflare trước khi viết cấu hình.

## Lệnh
**Toàn bộ code nằm trong `eat2save/`** – mọi đường dẫn code trong file này (`src/…`, `app/…`) tính từ thư mục đó. `package.json` ở gốc repo chỉ chuyển tiếp lệnh vào `eat2save/` (để Stop hook vẫn chạy typecheck + test); cài thư viện thì chạy `npm install` trong `eat2save/`. Chạy được từ gốc: `dev`, `build`, `typecheck`, `test`, `db:migrate:local`, `db:seed`, `sepay:mock`.

- `npm run dev` – chạy local tại http://localhost:5173 (D1/R2/Email giả lập trong `.wrangler/`)
- `npm run typecheck` – `tsc --noEmit`
- `npm test` – Vitest, chạy một lần (không watch). Test DB dùng shim D1 trên `node:sqlite` + migration thật
- `npm run build` – build production (không deploy)
- `npm run deploy` – build + deploy lên Workers (chỉ chạy khi tôi yêu cầu)
- `npm run db:generate` – sinh migration từ `src/db/schema.ts` (drizzle-kit)
- `npm run db:migrate:local` – áp migration vào D1 local
- `npm run db:seed` – xóa sạch D1 local rồi nạp dữ liệu demo (deal cho **hôm nay**, chạy lại mỗi ngày)
- `npm run sepay:mock <E2SXXXXXXXX> [số tiền]` – giả lập SePay gọi webhook (dev server phải đang chạy)
- `npm run cf-typegen` – sinh lại `worker-configuration.d.ts` sau khi sửa `wrangler.jsonc`
- Kích hoạt cron local: `curl -X POST -H "content-type: application/json" -d '{"cron":"*/5 * * * *"}' "http://localhost:5173/cdn-cgi/local/explorer/api/local/scheduled?worker=eat2save"`

## Cấu trúc
- `src/lib/rules/` luật thuần · `src/lib/data/` truy cập DB (lọc theo chủ sở hữu) · `src/lib/server/` env, auth, wrapper API
- `src/db/schema.ts` schema Drizzle · `migrations/` SQL · `worker/index.ts` entry Workers (fetch + cron)
- `app/` trang & API (khách: `/`, `/deal`, `/ban-do`, `/thanh-toan`, `/don-hang`, `/vi-diem`; quán: `/quan/*`; admin: `/admin/*`)
- Local chưa có domain email ⇒ xem email tại `/dev/mailbox`
- Sau khi chuyển/đổi tên thư mục mà `npm run dev` báo "file does not exist … optimize deps": xóa `eat2save/node_modules/.vite` rồi chạy lại

## Giao diện co giãn
- Mobile-first, phải dùng tốt từ 320px (máy nhỏ nhất) đến màn hình máy tính; không được tràn ngang.
- `<Page width="narrow|form|default|wide">`: form đăng nhập → `narrow`, form dài → `form`, trang chi tiết → `default`, danh sách → `wide`.
- Danh sách dùng lớp `.auto-grid` (cột tự co, chỉnh bề rộng tối thiểu qua `--min`); dải chip trên điện thoại dùng `overflow-x-auto no-scrollbar`.
- Menu: thanh dưới (`md:hidden`) trên điện thoại, thanh trên từ `md` (768px). Chừa vùng an toàn iPhone bằng `.safe-bottom` / `.safe-x`.

## Quy ước
- Giao diện tiếng Việt, mobile-first, màu chủ đạo xanh lá (chống lãng phí).
- Tiền: số nguyên VND, không dùng số thực. Format hiển thị `35.000đ`.
- Thời gian: lưu UTC, hiển thị `Asia/Ho_Chi_Minh`.
- Mọi luật nghiệp vụ nằm trong `src/lib/rules/` dạng hàm thuần, dễ test; route/API chỉ gọi lại.
- **Mỗi luật `BR-xx` trong SPEC phải có test, tên test bắt đầu bằng mã đó** (ví dụ `it("BR-06 từ chối giảm giá 45%")`).
- Thao tác tồn kho và đổi trạng thái đơn phải là câu UPDATE có điều kiện (nguyên tử), không đọc-rồi-ghi.
- Mọi kiểm tra quyền làm ở server.
- Không bao giờ commit secret. Secret đặt trong `.dev.vars` (local, đã gitignore) và `wrangler secret put` (production).
- Truy cập DB chỉ qua `src/lib/data/`, mỗi hàm nhận người đang đăng nhập và tự lọc theo chủ sở hữu (D1 không có Row Level Security). Chỉ dùng Drizzle / `bind()`, không nối chuỗi SQL.
- Mọi API validate input bằng Zod ở server.
- Không `console.log` trực tiếp; dùng `logSafe()` để che email, SĐT, STK, mã lấy hàng.
- Giao diện: ảnh có `alt`, tương phản ≥ 4.5:1, mọi thao tác làm được bằng bàn phím, có viền focus.
- `LAUNCH_CHECKLIST.md` (L-01 → L-20) là điều kiện để launch. Khi làm một mục: làm → chạy phần "Cách kiểm" → đánh `[x]` và ghi bằng chứng vào đúng dòng đó. Không đánh dấu xong khi chưa kiểm.
- Không tạo/xóa tài nguyên Cloudflare thật (D1, R2, domain, secret) khi tôi chưa yêu cầu.

## Những chỗ dễ sai
- Binding D1/R2/Email phải khai báo trong `wrangler.jsonc` và lấy qua env của Workers, không dùng `process.env`.
- Better Auth trên Workers: tạo instance theo từng request (vì binding D1 chỉ có trong request).
- IP người dùng lấy từ header `cf-connecting-ip`, không tin `x-forwarded-for`.
- Webhook SePay phải trả 200 nhanh; gửi email bằng `ctx.waitUntil`.
- Tài khoản nhận tiền (`SEPAY_BANK_CODE`, `SEPAY_BANK_ACCOUNT`, `SEPAY_ACCOUNT_NAME`) là secret (`wrangler secret put`), không ghi vào `wrangler.jsonc` vì repo có trên GitHub. Thiếu/sai ⇒ trang thanh toán ẩn QR. Cloudflare không cho secret trùng tên với biến thường đang deploy.
- Redirect sau đăng nhập chỉ cho phép đường dẫn nội bộ bắt đầu bằng `/` (không phải `//`).

## Stop hook
`.claude/settings.json` có Stop hook chạy typecheck + test mỗi khi bạn định dừng. Nếu hook báo lỗi, sửa cho xanh rồi mới dừng. Không được tắt/sửa hook để né lỗi.
