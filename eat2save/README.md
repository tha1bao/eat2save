# Eat2Save

Nền tảng bán đồ ăn còn ngon dư cuối ngày giá giảm 20–40% ở Hòa Lạc. Nghiệp vụ xem `SPEC.md`, điều kiện launch xem `LAUNCH_CHECKLIST.md`.

## Chạy local

```bash
npm install
cp .dev.vars.example .dev.vars   # điền secret dev (đã có sẵn nếu bạn dùng máy này)
npm run db:migrate:local
npm run db:seed                  # dữ liệu demo cho hôm nay
npm run dev                      # http://localhost:5173
```

Tài khoản demo (mật khẩu):

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | admin@eat2save.local | Admin@12345 |
| Khách | khach@eat2save.local | Khach@12345 |
| Chủ 2 quán (Lò bánh Mây + Trà sữa Mây Mơ) | chuquan1@eat2save.local | Quan@12345 |
| Chủ 1 quán (Cơm tấm Cô Ba, Cơm gà Bà Năm, Bếp nhà Mộc Miên, …) | chuquan2…11@eat2save.local | Quan@12345 |
| Quán đang chờ duyệt (Xôi – Bánh cuốn Liên Quan) | chuquan12@eat2save.local | Quan@12345 |

## Dữ liệu demo Hòa Lạc

`scripts/demo/hoalac.ts`: 13 quán quanh Hòa Lạc – Thạch Thất (12 quán đang bán + 1 quán chờ duyệt), 36 deal cho **hôm nay**
(món lẻ + combo S/M/L, đúng luật giảm 20–40% và khung giờ lấy hàng). Tọa độ quán lấy từ Google Maps theo địa danh trong địa chỉ.
Ảnh món là SVG vẽ bằng code (`scripts/demo/dishes.ts`)
xuất ra WebP trong `scripts/demo/images/`, không dùng ảnh ngoài.

```bash
npm run demo:images                     # vẽ lại 36 ảnh (thêm slug để vẽ vài ảnh, --sheet tờ.png để xem nhanh)
npm run demo:remote                     # xem trước sẽ nạp gì lên trang thật (D1 + R2 thật)
npm run demo:remote -- --yes            # nạp thật: chỉ thêm, không xóa gì; quán đã có thì cập nhật địa chỉ + tọa độ
```

- Deal chỉ có hạn trong ngày ⇒ muốn trang thật luôn có deal thì chạy lại `demo:remote -- --yes` mỗi ngày.
- Trên trang thật, chủ quán demo dùng email `…@demo.eat2save.invalid`, không có mật khẩu ⇒ không đăng nhập được.
- Quán demo hiện công khai trên trang thật. Đặt đơn ở quán demo sẽ ra mã VietQR thật của tài khoản nhận tiền ⇒ chỉ thử tới bước thanh toán, đừng chuyển khoản.

## Thử luồng thanh toán

1. Đăng nhập khách → chọn deal → "Đặt và thanh toán VietQR".
2. Copy mã `E2S…` trên trang thanh toán, chạy `npm run sepay:mock E2S…`.
3. Trang tự chuyển sang "Đã thanh toán", hiện mã lấy hàng + QR.
4. Đăng nhập chủ quán → "Quét mã" → nhập mã → khách được cộng điểm.

Email (xác minh, đặt lại mật khẩu, thông báo đơn) khi chạy local nằm ở `/dev/mailbox`.
