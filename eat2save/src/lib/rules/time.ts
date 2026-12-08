// Thời gian: lưu UTC (epoch ms), hiển thị Asia/Ho_Chi_Minh (UTC+7, không có giờ mùa hè).
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const VN_OFFSET = 7 * HOUR;
export const VN_TZ = "Asia/Ho_Chi_Minh";

/** 00:00 giờ VN của ngày chứa `ms`, trả về epoch ms (UTC). */
export function vnDayStart(ms: number): number {
  return Math.floor((ms + VN_OFFSET) / DAY) * DAY - VN_OFFSET;
}

export function sameVnDay(a: number, b: number): boolean {
  return vnDayStart(a) === vnDayStart(b);
}

/** Thứ Hai 00:00 giờ VN của tuần chứa `ms`. */
export function vnWeekStart(ms: number): number {
  const dayStart = vnDayStart(ms);
  // 1970-01-01 (VN) là thứ Năm => dow: 0 = thứ Hai.
  const dow = (Math.floor((dayStart + VN_OFFSET) / DAY) + 3) % 7;
  return dayStart - dow * DAY;
}

/** Ngày 1 của tháng VN chứa `ms` (00:00 VN). */
export function vnMonthStart(ms: number): number {
  const d = new Date(ms + VN_OFFSET);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - VN_OFFSET;
}

/** Cộng `months` tháng theo lịch VN (giữ giờ, kẹp ngày cuối tháng). */
export function addVnMonths(ms: number, months: number): number {
  const d = new Date(ms + VN_OFFSET);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const day = Math.min(d.getUTCDate(), lastDay);
  return (
    Date.UTC(y, m, day, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds()) -
    VN_OFFSET
  );
}

/** Tạo epoch ms từ ngày hôm nay (VN của `ref`) + "HH:MM". */
export function vnTimeOnDay(ref: number, hhmm: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) throw new Error("Giờ không hợp lệ");
  return vnDayStart(ref) + Number(m[1]) * HOUR + Number(m[2]) * MINUTE;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/**
 * Mốc lọc nhanh "lấy được sau" ở trang chủ: các giờ tròn sắp tới trong ngày (giờ VN), bắt đầu từ giờ tròn kế tiếp,
 * cách nhau `step` giờ, tối đa `count` mốc, muộn nhất 23:00 (deal chỉ trong ngày – BR-08).
 */
export function upcomingHourMarks(now: number, count = 3, step = 2): string[] {
  const marks: string[] = [];
  for (let h = Math.floor((now - vnDayStart(now)) / HOUR) + 1; h <= 23 && marks.length < count; h += step) marks.push(`${pad(h)}:00`);
  return marks;
}

/** "17:30" theo giờ VN. */
export function formatVnTime(ms: number): string {
  const d = new Date(ms + VN_OFFSET);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "29/11/2026" theo giờ VN. */
export function formatVnDate(ms: number): string {
  const d = new Date(ms + VN_OFFSET);
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function formatVnDateTime(ms: number): string {
  return `${formatVnTime(ms)} ${formatVnDate(ms)}`;
}
