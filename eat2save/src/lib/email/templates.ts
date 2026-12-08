import { pickupEmailExpiry } from "../rules/email";
import { formatVnd } from "../rules/money";
import { formatVnDate, formatVnTime } from "../rules/time";
import type { EmailMessage } from "../data/outbox";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(title: string, bodyHtml: string): string {
  return `<!doctype html><html lang="vi"><body style="margin:0;background:#f0fdf4;font-family:Arial,sans-serif;color:#14532d">
<div style="max-width:520px;margin:0 auto;padding:24px">
<p style="font-size:20px;font-weight:bold;color:#166534;margin:0 0 16px">Eat2Save</p>
<div style="background:#fff;border-radius:12px;padding:20px;color:#1f2937">
<h1 style="font-size:18px;margin:0 0 12px;color:#14532d">${esc(title)}</h1>${bodyHtml}
</div>
<p style="font-size:12px;color:#4b5563;margin-top:16px">Ăn ngon – cứu đồ ăn dư – tiết kiệm. Email tự động, vui lòng không trả lời.</p>
</div></body></html>`;
}

const button = (href: string, label: string) =>
  `<p><a href="${esc(href)}" style="display:inline-block;background:#166534;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(label)}</a></p>`;

export function verifyEmail(to: string, url: string): EmailMessage {
  return {
    to,
    subject: "Xác minh email Eat2Save",
    html: layout("Xác minh email của bạn", `<p>Bấm nút dưới đây để xác minh email và bắt đầu đặt deal.</p>${button(url, "Xác minh email")}<p style="font-size:12px">Nếu bạn không đăng ký, hãy bỏ qua email này.</p>`),
    text: `Xác minh email Eat2Save: ${url}`,
  };
}

export function resetPassword(to: string, url: string): EmailMessage {
  return {
    to,
    subject: "Đặt lại mật khẩu Eat2Save",
    html: layout("Đặt lại mật khẩu", `<p>Bấm nút dưới đây để đặt mật khẩu mới. Liên kết có hạn sử dụng ngắn.</p>${button(url, "Đặt lại mật khẩu")}`),
    text: `Đặt lại mật khẩu Eat2Save: ${url}`,
  };
}

type OrderInfo = {
  storeName: string;
  storeAddress: string;
  dealTitle: string;
  qty: number;
  amount: number;
  pickupStart: number;
  pickupEnd: number;
  pickupCode?: string | null;
  url: string;
};

const pickupWindow = (o: OrderInfo) => `${formatVnTime(o.pickupStart)}–${formatVnTime(o.pickupEnd)} ngày ${formatVnDate(o.pickupStart)}`;

export function orderPaid(to: string, o: OrderInfo): EmailMessage {
  return {
    to,
    subject: `Đã thanh toán – mã lấy hàng ${o.pickupCode}`,
    html: layout(
      "Thanh toán thành công",
      `<p>${esc(o.qty + " × " + o.dealTitle)} tại <b>${esc(o.storeName)}</b> (${esc(o.storeAddress)}).</p>
<p>Số tiền: <b>${formatVnd(o.amount)}</b></p>
<p>Giờ lấy hàng: <b>${pickupWindow(o)}</b></p>
<p style="font-size:28px;letter-spacing:6px;font-weight:bold;color:#166534">${esc(o.pickupCode ?? "")}</p>
<p>Đưa mã này (hoặc mã QR trong trang đơn) cho quán khi đến lấy.</p>${button(o.url, "Xem đơn")}`,
    ),
    text: `Thanh toán thành công. Mã lấy hàng: ${o.pickupCode}. Giờ lấy: ${pickupWindow(o)} tại ${o.storeName}. ${o.url}`,
    expiresAt: pickupEmailExpiry("paid", o), // BR-42
  };
}

export function pickupReminder(to: string, o: OrderInfo): EmailMessage {
  return {
    to,
    subject: `Còn 30 phút nữa đến giờ lấy hàng tại ${o.storeName}`,
    html: layout("Sắp đến giờ lấy hàng", `<p>Đơn ${esc(o.dealTitle)} tại <b>${esc(o.storeName)}</b> lấy trong khung <b>${pickupWindow(o)}</b>.</p>${button(o.url, "Xem mã lấy hàng")}`),
    text: `Sắp đến giờ lấy hàng: ${pickupWindow(o)} tại ${o.storeName}. ${o.url}`,
    expiresAt: pickupEmailExpiry("reminder", o), // BR-42
  };
}

export function orderCancelledByStore(to: string, o: OrderInfo): EmailMessage {
  return {
    to,
    subject: "Quán đã hủy đơn – bạn được hoàn 100%",
    html: layout(
      "Đơn đã bị quán hủy",
      `<p>Rất tiếc, <b>${esc(o.storeName)}</b> đã hủy đơn ${esc(o.dealTitle)} vì hết hàng. Bạn được hoàn <b>${formatVnd(o.amount)}</b>.</p><p>Vui lòng nhập số tài khoản nhận tiền hoàn trong trang đơn.</p>${button(o.url, "Nhập thông tin hoàn tiền")}`,
    ),
    text: `Quán ${o.storeName} đã hủy đơn. Bạn được hoàn ${formatVnd(o.amount)}. Nhập STK tại: ${o.url}`,
  };
}

export function refundStatus(to: string, status: "requested" | "refunded" | "complaint_accepted" | "complaint_rejected", amount: number, url: string): EmailMessage {
  const map = {
    requested: ["Đã nhận yêu cầu hoàn tiền", `Chúng tôi sẽ hoàn ${formatVnd(amount)} trong 1–3 ngày làm việc.`],
    refunded: ["Đã hoàn tiền", `E2S đã chuyển ${formatVnd(amount)} về tài khoản của bạn.`],
    complaint_accepted: ["Khiếu nại được chấp nhận", `Bạn được hoàn ${formatVnd(amount)}, tiền về trong 1–3 ngày làm việc.`],
    complaint_rejected: ["Khiếu nại không được chấp nhận", "Xem ghi chú của E2S trong trang đơn."],
  } as const;
  const [title, body] = map[status];
  return { to, subject: title, html: layout(title, `<p>${esc(body)}</p>${button(url, "Xem đơn")}`), text: `${title}. ${body} ${url}` };
}

export function storeApproved(to: string, storeName: string, url: string): EmailMessage {
  return {
    to,
    subject: `Quán ${storeName} đã được duyệt`,
    html: layout("Quán đã được duyệt", `<p><b>${esc(storeName)}</b> đã hoạt động trên Eat2Save. Bạn có thể đăng deal ngay.</p>${button(url, "Đăng deal")}`),
    text: `Quán ${storeName} đã được duyệt. Đăng deal: ${url}`,
  };
}
