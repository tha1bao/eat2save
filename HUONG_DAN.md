# EatTwoSave – Hướng dẫn triển khai với Claude Code (theo quy trình video 200Lab)

Bộ này gồm:
- `SPEC.md` – đặc tả nghiệp vụ (đã điền sẵn từ quyết định CP3/CP4, còn vài mục `[MỞ]`)
- `CLAUDE.md` – luật làm việc cho Claude Code
- `.claude/settings.json` + `.claude/hooks/check.mjs` – Stop hook tự chạy typecheck + test
- `LAUNCH_CHECKLIST.md` – 20 việc phải xong trước khi launch (bảo mật, vận hành, trợ năng), mã L-01 → L-20
- File này – các bước và prompt để dán vào Claude Code

Thứ tự: 0 Chuẩn bị → 1 Chốt SPEC → 2 Code → 3 Code review → 4 Security review → **5 Checklist 20 việc (phần làm được ở local)** → 6 Deploy → **7 Checklist phần production**

---

## Bước 0 – Chuẩn bị (làm 1 lần)

### 0.1 Cài trên máy
- **Node.js 22 LTS** trở lên và **Git** (Windows: cài Git for Windows, hook sẽ chạy qua Git Bash).
- **Claude Code**:
  - macOS/Linux: `curl -fsSL https://claude.ai/install.sh | bash`
  - Windows: xem hướng dẫn cài tại https://code.claude.com (PowerShell/WinGet)

### 0.2 Tài khoản cần có
| Dịch vụ | Việc cần làm | Ghi chú |
|---|---|---|
| Cloudflare | Tạo tài khoản, nâng **Workers Paid (5 USD/tháng)** | Gói trả phí như trong video |
| Tên miền | Mua 1 domain (vd `eat2save.id.vn`) và trỏ nameserver về Cloudflare | Email Sending cần domain để gửi thư; cũng dùng làm địa chỉ web |
| SePay | Đăng ký my.sepay.vn, **liên kết tài khoản ngân hàng nhận tiền** của nhóm | Gói Free có giới hạn số giao dịch/tháng; có chế độ Test |
| Google Cloud | Tạo OAuth Client (Web) để đăng nhập Google | Redirect URI: `https://<domain>/api/auth/callback/google` và `http://localhost:<port>/api/auth/callback/google` |
| GitHub | Tạo repo mới `eat2save` (private) | Để lưu code |

### 0.3 Tạo thư mục dự án
1. Tạo thư mục mới, ví dụ `eat2save`.
2. Giải nén bộ này vào đó (giữ nguyên thư mục ẩn `.claude/`).
3. Mở terminal trong thư mục, chạy `git init`, rồi `claude`.

### 0.4 Cài plugin & skill (trong Claude Code)
Gõ lần lượt, đợi lệnh trước xong:
```
/plugin marketplace add cloudflare/skills
/plugin install cloudflare@cloudflare
```
Thoát Claude Code (`/exit`), ở terminal chạy:
```
npx skills add better-auth/skills
npx skills add cloudflare/vinext
npx wrangler login
```
Mở lại `claude`. Gõ `/plugin` để kiểm tra plugin `cloudflare` đã bật.

---

## Bước 1 – Phỏng vấn chốt SPEC (chưa code)

> Trong video: prompt → Claude phỏng vấn → SPEC.md. Bản SPEC đã có sẵn, nên chỉ cần chốt các mục còn mở.

```
Đọc CLAUDE.md và SPEC.md. Đây là repo trống, chưa code gì.
Hãy phỏng vấn tôi để chốt tất cả mục [MỞ] và mục 17 "Câu hỏi mở" trong SPEC.md,
cùng bất kỳ chỗ nào bạn thấy mơ hồ hoặc mâu thuẫn. Hỏi bằng câu hỏi trắc nghiệm,
mỗi lượt tối đa 4 câu, có gợi ý phương án nên chọn.
Sau khi tôi trả lời, cập nhật SPEC.md (bỏ nhãn [MỞ], ghi quyết định), đổi phiên bản thành v1.0.
Chưa dựng project, chưa tạo gì trên Cloudflare.
```
Mẹo: số hoa hồng, tỉ lệ điểm nên lấy đúng theo file Excel tài chính (Phần 7) của nhóm.

---

## Bước 2 – Dựng project + code toàn bộ (Stop hook tự kiểm)

Gõ `/clear` rồi dán:
```
Dựng những gì SPEC.md mô tả. Be ambitious: làm đủ 3 phân hệ khách / quán / admin,
thanh toán SePay, email, ảnh R2, Rescue Points và giới thiệu bạn.
Chưa tạo tài nguyên thật trên Cloudflare ở bước này (dùng D1/R2 local của wrangler).

1. Dựng Next.js + vinext cho Cloudflare Workers theo skill nextjs-on-cloudflare,
   rồi cập nhật phần "Lệnh" trong CLAUDE.md (dev, typecheck, test, deploy).
2. Thêm script "typecheck" (tsc --noEmit) và "test" (vitest run) vào package.json
   ngay từ đầu để Stop hook trong .claude/settings.json hoạt động.
3. Schema D1 + migration cho toàn bộ bảng trong SPEC; seed dữ liệu demo:
   6 quán ở Hòa Lạc (2 tiệm bánh, 2 cà phê, 2 quán cơm), deal combo S/M/L và món lẻ,
   1 tài khoản admin, 1 khách demo.
4. Viết test cho từng luật BR-xx trong SPEC.md (tên test bắt đầu bằng mã BR),
   đặc biệt: giữ suất đồng thời (BR-12), webhook trùng/sai key/thiếu tiền (BR-15),
   chia tiền quán (BR-24), voucher/điểm/giới thiệu (BR-26..29).
5. Webhook SePay: test bằng payload giả lập; viết thêm script `npm run sepay:mock <mã đơn>`
   để giả lập tiền về khi chạy local.
6. Làm đúng từ đầu các quy ước trong CLAUDE.md để đỡ sửa về sau: .gitignore chặn
   .dev.vars và *.secrets.json, mọi truy vấn qua src/lib/data/, Zod cho mọi API, logSafe(),
   ảnh có alt. (Checklist đầy đủ sẽ kiểm riêng ở Bước 5, bước này chưa cần đánh dấu.)
7. Chưa commit, tôi muốn xem giao diện trước.

Những chỗ dễ sai: xem mục "Những chỗ dễ sai" trong CLAUDE.md.
```
Video mất khoảng 30–40 phút cho bước này. Khi xong, chạy `npm run dev` và tự bấm thử: đặt đơn → `npm run sepay:mock E2Sxxxx` → đơn chuyển sang đã thanh toán → vào trang quán nhập mã lấy hàng.

Có chỗ chưa ưng thì nói thẳng với Claude, ví dụ: *"Trang chủ nhìn như template, làm lại theo phong cách tươi, thân thiện sinh viên, ảnh món ăn to, giá giảm nổi bật"*.

Ưng rồi thì: `Commit toàn bộ với message "MVP v1" và đẩy lên GitHub repo <link repo>.`

---

## Bước 3 – Review code

`/clear` rồi:
```
/code-review
```
Đọc kết quả, rồi: `Sửa các lỗi mức Quan trọng và Trung bình, mỗi lỗi có test chứng minh đã sửa.`

## Bước 4 – Review bảo mật (chạy nhiều lượt)

`/clear` rồi:
```
/security-review
```
Sau đó thêm một lượt soát toàn repo:
```
Dùng một subagent soát bảo mật toàn bộ codebase (không chỉ diff), tập trung:
chiếm tài khoản khi đăng ký/xác minh email, leo quyền lên admin, IDOR giữa các quán,
giả mạo webhook SePay, race condition tồn kho và trạng thái đơn, open redirect,
upload file, rate limit. Với mỗi lỗi: cách khai thác, cách sửa, test chứng minh.
```
Trong video, mỗi lượt audit chỉ bắt được một phần lỗi — **chạy 2–3 lượt** đến khi không còn lỗi nghiêm trọng.

---

## Bước 5 – Checklist 20 việc trước launch (phần làm ở local)

> Theo video 2: **đừng dán cả 20 việc vào một prompt dài**, Claude sẽ bỏ sót. Mỗi lượt chỉ làm 1 mục (hoặc 1 nhóm nhỏ), làm xong kiểm luôn.

Các mục làm ở bước này: **L-01, L-02, L-03, L-04, L-05, L-07, L-08, L-10, L-11, L-12, L-13, L-14, L-17, L-18, L-19, L-20**.
(L-06, L-09, L-15, L-16 cần môi trường thật nên để Bước 7.)

Với **mỗi mục**, `/clear` rồi dán prompt mẫu, thay `L-xx`:
```
Mở LAUNCH_CHECKLIST.md, chỉ làm đúng mục L-xx. Không đụng mục khác.
1. Đọc cột "Áp vào EatTwoSave" và kiểm tra code hiện tại đã đạt chưa.
2. Nếu chưa: sửa code, viết test có mã L-xx trong tên (nếu mục kiểm được bằng test).
3. Chạy đúng các bước ở cột "Cách kiểm", cho tôi xem kết quả thật (output lệnh / tên test pass).
4. Chỉ khi kiểm đạt mới đánh [x] và ghi bằng chứng ngắn vào dòng L-xx.
Nếu mục cần tôi làm tay (dashboard, ảnh chụp), liệt kê từng bước cho tôi rồi dừng.
```
Muốn nhanh hơn có thể gộp theo nhóm nhỏ trong cùng một bảng (vd A: L-01 → L-04), nhưng không gộp quá 4 mục một lượt.

Xong cả nhóm, chạy một lượt kiểm chéo:
```
Đọc LAUNCH_CHECKLIST.md. Với mọi mục đã [x], tự kiểm lại bằng chứng có thật không
(chạy lại test/lệnh tương ứng). Mục nào bằng chứng không còn đúng thì bỏ dấu [x] và báo tôi.
```

---

## Bước 6 – Deploy lên Cloudflare Workers

`/clear` rồi:
```
Deploy app này lên Cloudflare Workers và gắn domain <domain của nhóm>.
- Tạo mới D1 "eat2save-db" và R2 bucket "eat2save-images" (không đụng tài nguyên khác),
  cập nhật wrangler.jsonc, chạy migration lên D1 remote, KHÔNG seed dữ liệu demo lên production
  trừ tài khoản admin.
- Cấu hình Email Sending cho domain (SPF/DKIM/DMARC) theo skill cloudflare-email-service.
- Secret: đọc từ file eat2save.secrets.json (tôi tự tạo, không commit) và nạp bằng
  wrangler secret put; không in giá trị secret ra màn hình.
- Bật Cron Trigger cho hết hạn đơn / no-show / nhắc lấy hàng.
- Sau khi deploy, kiểm tra trang chủ, đăng nhập, và endpoint webhook trả 401 khi sai key.
Hỏi tôi trước mỗi lệnh tạo tài nguyên.
```
File `eat2save.secrets.json` (tạo tay, **không commit**) gồm: `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SEPAY_WEBHOOK_API_KEY`, `ADMIN_EMAILS`, thông tin tài khoản ngân hàng nhận tiền.

Cuối cùng, trên my.sepay.vn → **Tích hợp Webhooks**: thêm URL `https://<domain>/api/webhooks/sepay`, kiểu xác thực **API Key** (đúng key trong secret), chỉ gửi khi có mã thanh toán với tiền tố `E2S`. Chạy thử bằng chế độ Test của SePay trước, rồi chuyển khoản thật 1 đơn nhỏ.

---

## Bước 7 – Checklist phần production (L-06, L-09, L-15, L-16, xác nhận L-17)

Mỗi mục một lượt, dùng lại prompt mẫu ở Bước 5. Lưu ý riêng:
- **L-06 – ngân sách:** bạn tự bật thông báo ngân sách/usage trong Cloudflare Billing và kiểm hạn mức gói SePay; Claude chỉ hướng dẫn.
- **L-09 – HTTPS:** bật Always Use HTTPS + HSTS trong dashboard, rồi để Claude chạy `curl -I http://<domain>` kiểm tra.
- **L-15/L-16 – sao lưu và khôi phục:** dặn Claude rõ *"khôi phục vào một D1 thử nghiệm mới, tuyệt đối không restore đè lên eat2save-db"*. Khôi phục đè lên DB thật sẽ làm mất các đơn phát sinh sau thời điểm sao lưu.
- **L-17 – Sentry:** tạo project Sentry, nạp DSN bằng `wrangler secret put`, ném thử một lỗi để xác nhận.

Khi cả 20 mục trong `LAUNCH_CHECKLIST.md` đã `[x]` và có bằng chứng thì mới mở cho khách thật.

---

## Mẹo khi làm
- Mỗi bước lớn `/clear` để Claude bắt đầu với ngữ cảnh sạch (CLAUDE.md và SPEC.md vẫn được đọc lại).
- Muốn đổi luật nghiệp vụ: sửa SPEC.md trước, rồi bảo Claude "SPEC vừa đổi BR-xx, cập nhật code và test".
- Kẹt ở đâu, chụp màn hình/copy lỗi gửi lại vào cuộc trò chuyện này để cùng xử lý.
