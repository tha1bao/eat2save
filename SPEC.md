# Eat2Save – SPEC (đặc tả nghiệp vụ MVP)

> **v1.4 – 08/12/2026.** Nguồn: quyết định CP3/CP4 của nhóm GR1 – EXE101; v0.2 thêm mục 17 (checklist 20 việc trước launch); v1.0 chốt toàn bộ mục `[MỞ]` qua phỏng vấn (xem mục 18); v1.1 thêm bản đồ, tìm quán và gợi ý theo hành vi (mục 19, BR-36 → BR-40); v1.2 chỉ mở đăng nhập bằng email khi gửi được thư, chưa có thì chỉ đăng nhập Google (BR-41); v1.3 bỏ thư chờ gửi đã quá hạn thay vì gửi dồn khi mới có domain gửi thư (BR-42). v1.4 chưa có Map Key Goong thì bản đồ dùng OpenFreeMap thay vì tắt (BR-37, mục 18 câu 19).
> Mỗi luật nghiệp vụ có mã `BR-xx`, mỗi yêu cầu trước launch có mã `L-xx` (xem `LAUNCH_CHECKLIST.md`). **Mỗi BR phải có ít nhất 1 test** mang đúng mã đó trong tên test.
> Không còn mục `[MỞ]`. Mọi thay đổi nghiệp vụ sau v1.0 phải ghi vào mục 18 và tăng phiên bản.
> Các con số đánh dấu ⚙️ là **cấu hình admin sửa được trên giao diện** (trang "Cấu hình phí"); giá trị ghi trong SPEC là mặc định. Khi giá trị ảnh hưởng đến tiền/điểm của một đơn, đơn lưu lại giá trị tại thời điểm đặt.

---

## 1. Tổng quan

Eat2Save là web app **mobile-first** giúp cửa hàng ăn uống bán thực phẩm còn tốt nhưng dư cuối ngày với giá giảm, khách đặt và trả tiền online rồi **tự đến quán lấy**.

- Khu vực ra mắt: **Hòa Lạc** (Hà Nội). Ngày ra mắt công khai: 05/04/2027.
- Loại cửa hàng ngay từ MVP: **tiệm bánh, quán cà phê, quán cơm**.
- Khác Too Good To Go: **không phải túi mù** – khách luôn thấy trước trong combo có gì.
- Giao diện tiếng Việt. Tiền tệ VND (số nguyên, không có phần thập phân). Múi giờ hiển thị `Asia/Ho_Chi_Minh`, lưu DB theo UTC.

## 2. Vai trò

| Vai trò | Mô tả |
|---|---|
| Khách (customer) | Xem deal, đặt, thanh toán VietQR, lấy hàng, đánh giá, khiếu nại, tích điểm, giới thiệu bạn |
| Chủ quán (merchant) | Đăng ký một hoặc nhiều quán (mỗi quán chờ duyệt riêng), đăng combo/món lẻ, quản lý đơn, xác nhận lấy hàng, xem doanh thu & đối soát |
| Admin | Duyệt/khóa quán, xem toàn bộ đơn, GMV, hoa hồng, xử lý khiếu nại/hoàn tiền, đối soát trả tiền quán, cấu hình phí |

- **BR-01** Một tài khoản có đúng một vai trò. Mặc định khi đăng ký là `customer`. Tài khoản `merchant` tạo qua luồng "Đăng ký cửa hàng". Tài khoản `admin` chỉ được gán cho email nằm trong biến môi trường `ADMIN_EMAILS` **và** đã xác minh email.
- **BR-02** Một tài khoản `merchant` sở hữu được **nhiều quán** (chuỗi). Chủ quán chỉ xem/sửa được dữ liệu của các quán mình sở hữu (deal, đơn, doanh thu); mỗi thao tác gắn với một quán cụ thể và server kiểm quán đó thuộc người đang đăng nhập. Khách chỉ xem được đơn của mình. Mọi kiểm tra quyền làm ở server, không tin dữ liệu từ client.

## 3. Đăng nhập (Better Auth)

- Email + mật khẩu (bắt buộc xác minh email trước khi đặt đơn) và **Google**.
- **BR-03** Chưa đăng nhập vẫn xem được danh sách deal; muốn đặt đơn phải đăng nhập và đã xác minh email.
- **BR-04** Giới hạn tần suất: đăng nhập/đăng ký/quên mật khẩu tối đa 5 lần/phút/IP (IP lấy từ header `cf-connecting-ip`).
- **BR-41** (v1.2) Đăng ký / đăng nhập / quên mật khẩu bằng **email + mật khẩu chỉ mở khi gửi được email**: đã cấu hình `EMAIL_FROM_DOMAIN` (mục 12), hoặc đang chạy local (thư xem ở `/dev/mailbox`). Chưa gửi được thư thì server tắt hẳn các đường này và trang chỉ còn nút **Google** (kể cả đăng ký cửa hàng); tài khoản Google đã được Google xác minh email nên đặt đơn được ngay (BR-03). Lý do: tài khoản email không nhận được thư xác minh sẽ kẹt, và còn chặn luôn đăng nhập Google bằng cùng địa chỉ. Cấu hình domain xong là email tự mở lại, không sửa code. Lỗi đăng nhập Google hiện bằng tiếng Việt, không hiện nguyên văn mã lỗi trên URL.
- Zalo ZNS: **không làm ở MVP** (để giai đoạn sau).

## 4. Cửa hàng

Thông tin: tên quán, loại (`bakery` | `cafe` | `rice`), địa chỉ, tọa độ (lat/lng), SĐT, ảnh, mô tả, **thông tin nhận tiền** (ngân hàng, số tài khoản, tên chủ TK), loại hình thuế (`household` = hộ kinh doanh | `company`).

- **BR-05** Mỗi quán mới có trạng thái `pending` (duyệt riêng từng quán, kể cả quán thứ hai của cùng chủ); chỉ khi admin duyệt (`active`) deal của quán mới hiện cho khách. Admin có thể `suspended` – khi đó mọi deal đang mở bị ẩn, đơn đã thanh toán vẫn phải được phục vụ hoặc hoàn tiền.

## 5. Sản phẩm (deal)

Hai loại:
1. **Combo S / M / L** – giá bán cố định **25.000 / 35.000 / 45.000đ** (3 size × 3 loại quán = 9 SKU). Quán phải liệt kê **các món bên trong** và **tổng giá trị gốc**.
2. **Món lẻ (Item Deal)** – quán tự đặt giá gốc và giá bán.

Mỗi lần đăng deal có: số lượng, khung giờ lấy hàng (bắt đầu – kết thúc, **trong ngày hôm nay** theo giờ VN), ảnh (tùy chọn), ghi chú dị ứng/thành phần (tùy chọn). Quán tự đăng **bất cứ lúc nào trong ngày** và được đăng nhiều deal trong cùng một ngày; không đăng trước cho ngày khác.

- **BR-06** Mức giảm của quán = `1 − giá bán / giá gốc` phải nằm trong **20% – 40%**, tính **chính xác bằng số nguyên, không làm tròn**: hợp lệ khi `5 × giá bán ≤ 4 × giá gốc` **và** `5 × giá bán ≥ 3 × giá gốc` (tức `giá bán / 0,8 ≤ giá gốc ≤ giá bán / 0,6`). Sai thì từ chối lưu và báo rõ khoảng giá gốc hợp lệ (cận dưới làm tròn lên, cận trên làm tròn xuống). Ví dụ combo S 25.000đ ⇒ giá gốc 31.250đ – 41.666đ; combo M 35.000đ ⇒ 43.750đ – 58.333đ; combo L 45.000đ ⇒ 56.250đ – 75.000đ.
- **BR-07** Combo phải có ít nhất 1 món trong danh sách nội dung; khách luôn thấy danh sách này trước khi đặt.
- **BR-08** Khung giờ lấy hàng: kết thúc sau bắt đầu ít nhất 30 phút, **không giới hạn độ dài tối đa** nhưng bắt đầu và kết thúc phải thuộc ngày hôm nay (giờ VN, kết thúc muộn nhất 23:59), và kết thúc phải sau thời điểm đăng ít nhất 30 phút (để còn bán được – xem BR-09).
- **BR-09** Deal **ngừng nhận đơn** khi hết số lượng hoặc khi còn **dưới 30 phút** đến giờ kết thúc khung lấy hàng; deal đóng hẳn khi qua giờ kết thúc. Không ai đặt được deal đã ngừng nhận đơn/đã đóng.
- **BR-10** Quán có thể giảm số lượng hoặc đóng deal sớm, nhưng không giảm xuống dưới số suất đã được giữ/đã bán.
- **BR-33** Khung 20–40% (BR-06) chỉ áp cho giá quán đặt. Voucher và Rescue Points do **E2S chịu**, nằm ngoài khung (tổng giảm khách thấy có thể vượt 40%) và **không làm giảm tiền quán nhận**.

## 6. Đặt đơn và thanh toán (SePay VietQR)

Luồng: chọn deal → chọn số lượng → áp voucher/điểm → tạo đơn `pending_payment` → hiện mã VietQR → khách chuyển khoản → SePay gọi webhook → đơn `paid` → khách nhận **mã lấy hàng**.

- **BR-11** Mỗi đơn chỉ chứa **một deal của một quán**, số lượng 1–3 suất.
- **BR-12** Tạo đơn thì **giữ suất** ngay (trừ tồn kho bằng một câu lệnh nguyên tử có điều kiện `remaining >= qty`). Hai khách đặt cùng lúc suất cuối thì chỉ một người thành công.
- **BR-13** Đơn `pending_payment` quá **15 phút** chưa nhận tiền ⇒ `expired`, trả lại suất cho deal và trả lại voucher/điểm đã áp. Hạn thanh toán không vượt giờ kết thúc khung lấy hàng: `hạn = min(lúc tạo + 15 phút, giờ kết thúc khung)` (với BR-09 thì thực tế luôn là 15 phút).
- **BR-14** Mỗi đơn có **mã thanh toán** dạng `E2S` + 8 ký tự hex ngẫu nhiên (crypto), duy nhất trong DB, không dùng số tăng dần hay thời gian. Nội dung chuyển khoản trong QR chính là mã này.
- **BR-15** Webhook SePay:
  - Xác thực header `Authorization: Apikey <SEPAY_WEBHOOK_API_KEY>` bằng so sánh an toàn thời gian; sai ⇒ 401.
  - Chỉ xử lý `transferType = "in"`.
  - **Chống trùng**: lưu `id` giao dịch SePay vào bảng có ràng buộc UNIQUE; giao dịch đã xử lý ⇒ vẫn trả `200 {"success": true}` nhưng không làm gì thêm.
  - Khớp đơn theo `code`; chỉ chuyển `pending_payment → paid` khi `transferAmount >= số tiền phải trả`, trong **một câu UPDATE có điều kiện**.
  - Tiền về nhưng đơn đã `expired`/không khớp/thiếu tiền ⇒ ghi vào danh sách "giao dịch cần xử lý tay" cho admin (để hoàn lại), không tự đổi trạng thái đơn.
  - Trả lời trong vòng vài giây; gửi email làm sau (không chặn phản hồi).
- **BR-16** Số tiền phải trả = `giá bán × số lượng − voucher − điểm quy đổi`, không bao giờ âm và tối thiểu 1.000đ.
- **BR-34** Khách chuyển **dư** tiền: đơn vẫn chuyển `paid` bình thường; phần dư (`transferAmount − số tiền phải trả`) được ghi vào danh sách "giao dịch cần xử lý tay" để admin **hoàn tay** cho khách. Không tự đổi phần dư thành điểm, không giữ lại.

## 7. Lấy hàng

- **BR-17** Đơn `paid` có **mã lấy hàng 6 ký tự** (chữ in hoa + số, bỏ ký tự dễ nhầm O/0/I/1) và mã QR chứa mã đó. Chủ quán nhập/quét mã ⇒ đơn `completed`.
- **BR-18** Chỉ xác nhận lấy hàng được từ **15 phút trước giờ bắt đầu** đến **30 phút sau giờ kết thúc** khung lấy hàng (30 phút ân hạn). Mã của quán khác ⇒ báo "không tìm thấy đơn", không lộ thông tin đơn.
- **BR-19** Qua giờ kết thúc khung lấy hàng **30 phút** mà chưa lấy ⇒ `no_show`. No-show **không hoàn tiền**, quán vẫn được nhận tiền (tính như đơn `completed` ở mục 9). Đơn no-show **không** được cộng Rescue Points, không kích hoạt thưởng giới thiệu và không được đánh giá.

## 8. Hủy, khiếu nại, hoàn tiền

- **BR-20** Khách tự hủy đơn `paid` được (hoàn 100%) khi thỏa **một trong hai**: (a) còn **≥ 60 phút** trước giờ bắt đầu lấy hàng; hoặc (b) trong **10 phút đầu sau khi thanh toán** (tính từ lúc đơn chuyển `paid`), kể cả khi khung giờ đã bắt đầu. Hủy ⇒ `refund_pending`, trả lại suất, trả lại voucher/điểm. Ngoài hai trường hợp trên thì không tự hủy được (chỉ còn khiếu nại sau khi `completed`).
- **BR-21** Quán hủy đơn `paid` (hết hàng thật) ⇒ `refund_pending` hoàn 100%, ghi lại số lần quán hủy.
- **BR-22** Khiếu nại: khách gửi trong **24 giờ** sau khi `completed`, kèm lý do và ảnh (tối đa 3). Admin phải xử lý trong 24 giờ (hiển thị đồng hồ SLA). Chấp nhận ⇒ hoàn toàn bộ hoặc một phần.
- **BR-35** Khi chấp nhận khiếu nại, admin **bắt buộc chọn bên chịu lỗi**: *lỗi quán* (thiếu món, hỏng, sai mô tả…) ⇒ số tiền hoàn bị **trừ vào tiền trả quán** ở kỳ đối soát chứa đơn; nếu kỳ đó đã "đã chuyển" thì tạo khoản trừ ở **kỳ kế tiếp** của quán. *Lỗi khác* ⇒ **E2S chịu**, tiền quán nhận không đổi. Đơn do quán hủy (BR-21) không vào kỳ đối soát nào.
- **BR-23** Hoàn tiền bằng **chuyển khoản ngân hàng về tài khoản khách** (khách nhập STK lúc yêu cầu). Admin chuyển tay rồi bấm "Đã hoàn" kèm mã giao dịch ⇒ `refunded`. Cam kết tiền về 1–3 ngày làm việc. Điểm/voucher đã dùng được trả lại.

## 9. Phí, thuế và tiền trả quán

Với mỗi đơn `completed` hoặc `no_show` (tính trên **giá bán × số lượng**, trước voucher/điểm do E2S chịu):
- Hoa hồng E2S = `COMMISSION_RATE` × giá trị đơn, mặc định **15%** ⚙️. Đơn lưu lại tỉ lệ tại thời điểm đặt.
- Phí thanh toán **0,8%** ⚙️ – quán chịu.
- Thuế khấu trừ **1,5%** ⚙️ nếu quán là hộ kinh doanh; 0% nếu là công ty.
- Tỉ lệ lưu dạng số nguyên **phần vạn (basis points)**, ví dụ 15% = 1500, để không dùng số thực.
- **BR-24** Tiền quán nhận = giá trị đơn − hoa hồng − phí thanh toán − thuế khấu trừ. Mỗi khoản làm tròn đến đồng (làm tròn nửa lên) **trước khi trừ**, và tổng các khoản + tiền quán nhận phải đúng bằng giá trị đơn.
- **BR-25** Đối soát: admin tạo kỳ trả tiền cho từng quán, mặc định **hàng tuần** ⚙️ (thứ Hai 00:00 → Chủ nhật 23:59 giờ VN, chuyển tiền đầu tuần sau; đổi được sang ngày / 2 tuần). Kỳ liệt kê đơn `completed`/`no_show` trong kỳ và các khoản trừ khiếu nại (BR-35), đánh dấu "đã chuyển" kèm mã giao dịch. Một đơn chỉ thuộc một kỳ. Tiền trả quán của một kỳ không âm – nếu khoản trừ lớn hơn thì phần còn lại chuyển sang kỳ sau.

## 10. Voucher, Rescue Points, giới thiệu bạn

- **BR-26** Voucher đơn đầu **5.000đ** ⚙️: mỗi tài khoản dùng 1 lần, **tự động áp** cho đơn khi tài khoản chưa có đơn `paid` nào; tại một thời điểm voucher chỉ được giữ bởi **một** đơn `pending_payment` (đơn thứ hai tạo song song không được áp). (Đã gộp "mã đăng ký sớm" vào đây.) Dùng chung được với Rescue Points trong cùng đơn. Đơn `expired`, bị hủy hoặc được hoàn ⇒ trả lại quyền dùng voucher.
- **BR-27** Rescue Points (tham khảo GrabRewards, rút gọn, không có hạng thành viên ở MVP). Chi phí điểm do E2S chịu. Các số dưới đây là mặc định ⚙️:
  - **Tích:** chỉ khi đơn `completed`, được `floor(số tiền khách thực trả / 1.000)` điểm (1 điểm / 1.000đ).
  - **Đổi:** theo bội số 100 điểm, **100 điểm = giảm 5.000đ**, trừ thẳng vào đơn; tiền giảm bằng điểm tối đa **30% giá trị đơn** (giá bán × số lượng) và vẫn phải thỏa BR-16.
  - **Hạn:** giống Grab – **toàn bộ** số dư hết hạn nếu **3 tháng liên tiếp** không có lần tích điểm nào (tính từ lần tích gần nhất). Có lần tích mới thì hạn của toàn bộ số dư được gia hạn. Cron hằng ngày xóa điểm hết hạn và ghi sổ.
  - Mọi thay đổi điểm ghi vào sổ điểm (cộng / đổi / trả lại / trừ lại / hết hạn); số dư = tổng sổ.
- **BR-28** Giới thiệu bạn: mỗi khách có một mã giới thiệu. Người mới nhập mã khi đăng ký; khi người mới có **đơn `completed` đầu tiên**, người giới thiệu được **+50 điểm** ⚙️ (lần cộng này cũng gia hạn điểm theo BR-27). Người mới không có thưởng riêng ngoài voucher đơn đầu (BR-26). Không tự giới thiệu chính mình, mỗi tài khoản chỉ được giới thiệu một lần, tối đa **20 lượt thưởng/người/tháng** ⚙️ (tháng theo giờ VN).
- **BR-29** Điểm bị trừ lại nếu đơn tạo ra điểm đó (kể cả thưởng giới thiệu) bị hoàn tiền sau đó. **Số dư không bao giờ âm**: chỉ trừ tối đa bằng số dư hiện có, phần thiếu bỏ qua. Điểm khách đã dùng cho đơn bị hoàn thì được trả lại (BR-23).

## 11. Đánh giá

- **BR-30** Chỉ đơn `completed` mới được đánh giá, mỗi đơn 1 lần, trong 7 ngày, 1–5 sao + bình luận (≤ 500 ký tự). Điểm trung bình quán hiển thị trên trang quán.

## 12. Thông báo (Cloudflare Email Sending)

Email gửi khi: xác minh email, quên mật khẩu, đơn đã thanh toán (kèm mã lấy hàng), **nhắc 30 phút trước khung lấy hàng** (Cron Trigger mỗi 5 phút; bỏ qua nếu đơn thanh toán khi đã còn dưới 30 phút đến giờ bắt đầu), đơn bị quán hủy, trạng thái khiếu nại/hoàn tiền, quán được duyệt.
- Tên miền gửi thư **chưa mua** (dự kiến kiểu `eat2save.id.vn`). Code đọc từ cấu hình `EMAIL_FROM_DOMAIN` (biến trong `wrangler.jsonc`), địa chỉ gửi `no-reply@<EMAIL_FROM_DOMAIN>`; không viết cứng domain trong code. Ở local, khi chưa có domain thì giả lập việc gửi và ghi log qua `logSafe`. Bản deploy chưa có domain thì không gửi được thư nào ⇒ chỉ đăng nhập bằng Google (BR-41); khách xem mã lấy hàng ở trang "Đơn của tôi". Thư phát sinh lúc chưa có domain chỉ được gửi bù khi cấu hình xong nếu còn hạn (BR-42).
- **BR-31** Gửi email thất bại không làm hỏng giao dịch chính (đơn vẫn `paid`), lỗi được ghi log để gửi lại (chỉ khi thư còn hạn – BR-42).
- **BR-42** (v1.3) Thư nằm chờ trong hàng đợi gửi đã **quá hạn thì bỏ, không gửi nữa** (trạng thái `failed`, lý do "Quá hạn, không gửi"), để ngày cấu hình `EMAIL_FROM_DOMAIN` khách không nhận hàng loạt thư cũ, lỗi thời. Hạn gửi là mốc **sớm hơn** giữa:
  - **24 giờ** sau lúc tạo thư (mọi loại thư);
  - hạn riêng: thư **nhắc giờ lấy** hết hạn khi tới giờ bắt đầu lấy; thư **đã thanh toán** (kèm mã lấy hàng) hết hạn khi qua giờ kết thúc lấy + 30 phút ân hạn (lúc đó đơn đã `completed`/`no_show` – BR-18, BR-19).
  - Đúng mốc hạn cũng tính là quá hạn. Cron gửi lại (BR-31) bỏ toàn bộ thư quá hạn trước khi gửi, kể cả khi chưa có domain, nên thư quá hạn không chặn thư mới.

## 13. Ảnh (R2)

- **BR-32** Ảnh tải lên chỉ nhận JPEG/PNG/WebP, ≤ 2 MB, kiểm tra theo nội dung file chứ không chỉ đuôi; tên file trong R2 do server sinh ngẫu nhiên.

## 14. Trang cần có

**Khách:** Trang chủ (mục "Đơn sắp lấy" ở đầu trang khi khách có đơn đã thanh toán còn lấy được – BR-18, kèm nút xem mã lấy hàng và chỉ đường; deal đang mở ở Hòa Lạc, thẻ deal ghi "Đặt trước HH:MM" khi còn ≤ 2 giờ tới giờ ngừng nhận đơn – BR-09; lọc theo loại quán/size/giờ lấy, trên điện thoại dải lọc bám đỉnh khi cuộn; sắp xếp theo khoảng cách nếu cho phép định vị, mục "Gợi ý cho bạn" – BR-39) · Chi tiết deal (mục "Có thể bạn thích" – BR-40) · Trang quán · **Bản đồ quán** (tìm quán, lọc theo loại, tô nổi quán gợi ý – BR-36, BR-37) · Thanh toán (QR, đếm ngược 15 phút, tự chuyển sang thành công) · Đơn của tôi (mã lấy hàng + QR) · Khiếu nại · Ví điểm & giới thiệu · Tài khoản (bật/tắt gợi ý theo sở thích, xóa lịch sử xem – BR-38).
**Quán:** Đăng ký quán (thêm quán mới) · Chọn quán đang thao tác (khi có nhiều quán) · Bảng điều khiển hôm nay · Đăng deal nhanh (mục tiêu < 2 phút, có nút "đăng lại deal hôm qua") · Đơn hàng · Quét mã lấy hàng · Doanh thu & đối soát.
**Admin:** Duyệt quán · Đơn hàng · Khiếu nại (SLA 24h) · Giao dịch cần xử lý tay · Đối soát trả tiền quán · Cấu hình phí (mọi giá trị ⚙️: hoa hồng, phí thanh toán, thuế, voucher đơn đầu, tỉ lệ tích / đổi / trần / hạn điểm, thưởng giới thiệu, chu kỳ đối soát) · Thống kê (GMV, doanh thu E2S, số đơn, khách hoạt động).

## 15. Ngoài phạm vi MVP

Giao hàng, app native, Zalo ZNS, Boost/Spotlight (chỉ thử nghiệm), đồng bộ KiotViet/Sapo, AI dự báo, Web Push.

## 16. Kỹ thuật (chốt theo video 200Lab)

Next.js (App Router) chạy bằng **vinext** trên **Cloudflare Workers** · **D1** (qua Drizzle) · **Better Auth** · **Cloudflare Email Sending** · **R2** · **SePay** (VietQR + webhook) · Zod cho validate · **Sentry** (`@sentry/cloudflare`, `sendDefaultPii: false`) **kèm Workers Observability** cho theo dõi lỗi · Cron Trigger cho hết hạn đơn / no-show / nhắc lấy hàng / hết hạn điểm / xóa lịch sử xem quá hạn / sao lưu D1 · **Goong Maps** (vẽ bằng thư viện MapLibre GL, chỉ tải ở trang bản đồ) cho bản đồ quán.

## 17. Yêu cầu trước khi launch (bảo mật, vận hành, trợ năng)

App **chỉ được coi là sẵn sàng launch** khi cả 20 mục `L-01` → `L-20` trong `LAUNCH_CHECKLIST.md` đã xong và có bằng chứng. Tóm tắt:

- **Bí mật & phân quyền:** key chỉ ở server (L-01), `.gitignore` chặn file bí mật (L-02), mọi truy vấn lọc theo chủ sở hữu thay cho RLS (L-03), kiểm quyền ở server chứ không chỉ ẩn nút (L-04).
- **Chặn lạm dụng:** rate limit đăng nhập/tạo đơn/upload (L-05), cảnh báo ngân sách Cloudflare/SePay (L-06), validate mọi input ở server (L-07), chỉ dùng truy vấn có tham số (L-08).
- **Đăng nhập & dữ liệu nhạy cảm:** HTTPS + HSTS (L-09), cookie `HttpOnly` + `Secure` (L-10), băm mật khẩu bằng thuật toán chậm (L-11), giới hạn file upload (L-12), log không chứa email/SĐT/STK/mã lấy hàng (L-13).
- **Vận hành:** không còn lỗ hổng high/critical trong thư viện (L-14), sao lưu D1 tự động (L-15) và đã diễn tập khôi phục (L-16), Sentry bắt lỗi (L-17).
- **Trợ năng:** ảnh có `alt` (L-18), độ tương phản ≥ 4.5:1 (L-19), dùng được hoàn toàn bằng bàn phím (L-20).

Các mục kiểm được bằng code phải có test mang mã `L-xx` trong tên, giống `BR-xx`.

## 18. Nhật ký quyết định (v1.0 – 29/11/2026, v1.1 – 02/12/2026, v1.2 – 08/12/2026, v1.3 – 08/12/2026)

Các câu hỏi mở của v0.2 và những chỗ mơ hồ/mâu thuẫn phát hiện khi rà soát, đã chốt qua phỏng vấn:

| # | Câu hỏi | Quyết định | Áp vào |
|---|---|---|---|
| 1 | Voucher E2S có nằm trong khung 20–40%? | Không – voucher/điểm do E2S chịu, nằm ngoài khung, không giảm tiền quán | BR-33 |
| 2 | Khách chuyển dư tiền | Đơn vẫn `paid`, phần dư vào "giao dịch cần xử lý tay", admin hoàn tay | BR-34 |
| 3 | No-show có hoàn tiền? | Không hoàn, quán vẫn nhận tiền | BR-19 |
| 4 | Mốc khách tự hủy | ≥ 60 phút trước giờ bắt đầu **hoặc** trong 10 phút đầu sau thanh toán | BR-20 |
| 5 | Tỉ lệ hoa hồng | 15%, admin sửa được trên giao diện | Mục 9 |
| 6 | Rescue Points & giới thiệu | Kiểu Grab rút gọn: 1 điểm/1.000đ, 100 điểm = 5.000đ, trần 30%, toàn bộ điểm hết hạn sau 3 tháng không tích; người giới thiệu +50 điểm | BR-27, BR-28 |
| 7 | Chu kỳ trả tiền quán | Hàng tuần, admin đổi được | BR-25 |
| 8 | Tên miền gửi email | Chưa có, sẽ mua sau; dùng cấu hình `EMAIL_FROM_DOMAIN` | Mục 12 |
| 9 | Các con số tiền/điểm có cố định? | Không – là cấu hình admin sửa được (⚙️), đơn lưu giá trị lúc đặt | Đầu SPEC, mục 14 |
| 10 | Deal "đăng linh hoạt, cả ngày" vs BR-08 (tối đa 4 giờ) | Bỏ giới hạn 4 giờ; khung trong ngày hôm nay, ≥ 30 phút; đăng lúc nào cũng được, nhiều deal/ngày; không đăng trước cho ngày khác | BR-08 |
| 11 | Khoảng hở 30 phút giữa BR-18 và BR-19 | Xác nhận lấy hàng được đến 30 phút sau giờ kết thúc (ân hạn), sau đó `no_show` | BR-18 |
| 12 | Ai chịu tiền hoàn khi khiếu nại | Admin chọn bên lỗi: lỗi quán ⇒ trừ tiền trả quán (kỳ sau nếu đã chuyển); lỗi khác ⇒ E2S chịu | BR-35, BR-25 |
| 13 | Đặt đơn sát giờ kết thúc khung | Ngừng nhận đơn khi còn < 30 phút; hạn thanh toán không vượt giờ kết thúc | BR-09, BR-13 |
| 14 | BR-06 "làm tròn 0,1%" mâu thuẫn với ví dụ 41.666đ | Tính chính xác bằng số nguyên, không làm tròn | BR-06 |
| 15 | Theo dõi lỗi | Sentry + Workers Observability | Mục 16, L-17 |
| 16 | Trừ lại điểm khi hoàn tiền | Số dư không âm, chỉ trừ tối đa bằng số dư | BR-29 |
| 17 | Voucher dùng chung với điểm? Voucher khi đơn `expired`? | Voucher đơn đầu tự áp, dùng chung được với điểm; đơn `expired`/hủy/hoàn trả lại voucher và điểm | BR-26, BR-13 |
| 18 | Một chủ quán có nhiều quán? | Có – một tài khoản merchant sở hữu nhiều quán, mỗi quán duyệt riêng; BR-01 giữ nguyên (chủ quán mua hàng bằng tài khoản khách riêng) | BR-02, BR-05 |
| 19 | (v1.1) Bản đồ dùng nguồn nào? | **Goong Maps**, vẽ bằng MapLibre GL. Map Key là key công khai phía trình duyệt: đặt trong secret `GOONG_MAPTILES_KEY` (không commit), giới hạn theo domain trong trang quản trị Goong. (v1.4) Chưa có Map Key ⇒ dùng **OpenFreeMap** (dữ liệu OpenStreetMap, miễn phí, không cần key), nhãn địa danh ưu tiên tên tiếng Việt | BR-37, mục 16 |
| 20 | (v1.1) Gợi ý dựa trên dữ liệu nào? | Chỉ khách đã đăng nhập: lượt xem deal/quán + đơn đã mua + đánh giá; lưu 90 ngày; mặc định bật, khách tắt và xóa lịch sử được; người chưa đăng nhập chỉ thấy gợi ý chung | BR-38, BR-39 |
| 21 | (v1.1) Gợi ý hiện ở đâu? | Trang chủ ("Gợi ý cho bạn"), trang deal ("Có thể bạn thích"), bản đồ (tô nổi quán gợi ý) | BR-39, BR-40 |
| 22 | (v1.1) Gợi ý có phải "AI dự báo" (mục 15)? | Không – chấm điểm theo luật cố định, giải thích được (mỗi gợi ý có lý do). AI dự báo vẫn ngoài phạm vi | BR-39 |
| 23 | (v1.1) Tìm kiếm khi gõ không dấu? | Có – không phân biệt hoa/thường và dấu, khớp theo đầu từ; áp cho cả ô tìm deal ở trang chủ | BR-36 |
| 24 | (v1.2) Chưa có domain gửi email thì đăng nhập thế nào? | Tạm **chỉ đăng nhập/đăng ký bằng Google** (kể cả chủ quán); email + mật khẩu tự mở lại khi cấu hình `EMAIL_FROM_DOMAIN`. Tài khoản email đã kẹt (chưa xác minh) được xóa tay khi chủ tài khoản yêu cầu | BR-41, mục 3, mục 12 |
| 25 | (v1.3) Thư chờ gửi từ lúc chưa có domain có được gửi bù khi cấu hình `EMAIL_FROM_DOMAIN`? | Chỉ gửi thư còn hạn. Thư quá **24 giờ** bị bỏ; thư nhắc giờ lấy hết hạn khi tới giờ bắt đầu lấy; thư đã thanh toán hết hạn khi qua giờ kết thúc lấy + 30 phút. Thư quá hạn chuyển `failed`, ghi lý do, không gửi | BR-42, BR-31, mục 12 |

## 19. Bản đồ, tìm quán và gợi ý (v1.1)

- **BR-36** Tìm kiếm:
  - Không phân biệt hoa/thường và dấu tiếng Việt (`đ` = `d`): "banh mi" tìm ra "Bánh mì", "DUONG 21" ra "Đường 21".
  - Từ khóa (tối đa 60 ký tự) được tách thành các từ; **mọi từ đều phải khớp**, và mỗi từ khớp với **đầu một từ** trong nội dung (gõ "mi" khớp "mì" nhưng không khớp "tiệm"). Từ khóa chỉ toàn ký tự đặc biệt ⇒ không có kết quả.
  - Tìm quán (trang bản đồ): khớp tên quán, địa chỉ, mô tả, tên deal và món của các deal đang nhận đơn; chỉ quán `active` (BR-05). Thứ tự: khớp trên tên quán trước, rồi quán đang có deal, rồi theo tên.
  - Tìm deal (trang chủ): khớp tên deal, tên quán và món trong combo; giữ thứ tự theo giờ lấy.
- **BR-37** Bản đồ quán:
  - Hiện mọi quán `active` tại tọa độ quán đã khai, kèm số deal đang nhận đơn (BR-09) và giá thấp nhất; lọc được theo loại quán và "chỉ quán đang có deal".
  - Nguồn bản đồ: Goong khi có Map Key; chưa có Map Key thì OpenFreeMap (OpenStreetMap, không cần key), nhãn địa danh ưu tiên tên tiếng Việt (`name:vi`, rồi tên địa phương, rồi tên tiếng Anh).
  - Luôn có **danh sách quán** đi kèm bản đồ (dùng được bằng bàn phím và trình đọc màn hình – L-20); bản đồ lỗi thì danh sách vẫn dùng được.
  - Vị trí của khách (nút "Vị trí của tôi") chỉ xử lý trong trình duyệt để tính khoảng cách, **không gửi lên server, không lưu**.
- **BR-38** Lịch sử xem (dữ liệu cho gợi ý):
  - Chỉ ghi cho tài khoản `customer` đã đăng nhập và **đang bật** "Gợi ý theo sở thích" (mặc định bật). Chỉ ghi 2 loại: xem chi tiết deal, xem trang quán (kèm thời điểm). Không ghi vị trí, không ghi từ khóa tìm kiếm.
  - Cùng một deal/quán trong cùng khung 30 phút chỉ tính 1 lượt; tối đa 120 lượt ghi/giờ/tài khoản (L-05).
  - Lưu tối đa **90 ngày**; cron hằng ngày xóa phần quá hạn.
  - Khách tắt "Gợi ý theo sở thích" ⇒ ngừng ghi và không dùng dữ liệu cá nhân (lượt xem, đơn, đánh giá) để gợi ý. Bấm "Xóa lịch sử xem" ⇒ xóa ngay toàn bộ lượt xem của mình. Khách chỉ xóa được lịch sử của chính mình (L-03).
- **BR-39** "Gợi ý cho bạn" (trang chủ) và tô nổi trên bản đồ:
  - Ứng viên: deal đang nhận đơn (BR-09) của quán `active`; bỏ deal mà khách đang có đơn `pending_payment`/`paid`; bỏ quán khách đã đánh giá ≤ 2 sao trong 90 ngày.
  - Tín hiệu cá nhân trong 90 ngày, càng cũ càng nhẹ (giảm một nửa sau mỗi 14 ngày): mỗi đơn đã thanh toán (`paid`/`completed`/`no_show`) nặng gấp 5 lượt xem; đánh giá ≥ 4 sao cộng thêm cho quán. Từ đó tính độ thích từng quán và từng loại quán.
  - Điểm gợi ý cộng các phần: quán hay ghé, loại quán hay chọn, "khách có cùng quán quen cũng mua ở đây" (chỉ đếm số khách, không lộ danh tính), độ phổ biến hôm nay (tỉ lệ suất đã bán), đánh giá quán (từ 3 lượt), mức giảm, sắp ngừng nhận đơn (còn ≤ 2 giờ). Trọng số cố định trong code (không phải cấu hình ⚙️).
  - Tối đa **6 deal**, tối đa **2 deal/quán**; mỗi deal kèm **một lý do ngắn** (ví dụ "Bạn từng mua ở quán này", "Sắp ngừng nhận đơn").
  - Chưa đăng nhập, không phải khách, chưa có lịch sử hoặc đã tắt gợi ý ⇒ gợi ý chung **"Đang được đặt nhiều"** (chỉ dùng độ phổ biến, đánh giá, mức giảm, giờ), không dùng dữ liệu cá nhân.
  - Trang chủ chỉ hiện mục này khi không lọc/tìm và có **từ 4 deal đang mở**. Bản đồ luôn tô nổi quán của các deal được gợi ý.
- **BR-40** "Có thể bạn thích" (trang chi tiết deal): tối đa **4** deal khác đang nhận đơn, tối đa 2 deal/quán, không gồm deal đang xem. Ưu tiên: khách đã mua ở quán này cũng mua, cùng loại quán, gần quán này (≤ 1 km, tính từ tọa độ hai quán) và độ thích cá nhân (chỉ khi được phép theo BR-38). Mỗi deal kèm một lý do.
