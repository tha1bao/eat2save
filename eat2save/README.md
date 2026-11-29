# EatTwoSave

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
| Chủ 2 quán (Tiệm bánh An An + Cà phê An An) | chuquan1@eat2save.local | Quan@12345 |
| Chủ quán khác | chuquan2…5@eat2save.local | Quan@12345 |
| Quán đang chờ duyệt | chuquan6@eat2save.local | Quan@12345 |

## Thử luồng thanh toán

1. Đăng nhập khách → chọn deal → "Đặt và thanh toán VietQR".
2. Copy mã `E2S…` trên trang thanh toán, chạy `npm run sepay:mock E2S…`.
3. Trang tự chuyển sang "Đã thanh toán", hiện mã lấy hàng + QR.
4. Đăng nhập chủ quán → "Quét mã" → nhập mã → khách được cộng điểm.

Email (xác minh, đặt lại mật khẩu, thông báo đơn) khi chạy local nằm ở `/dev/mailbox`.
