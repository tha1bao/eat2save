// Tiền: số nguyên VND. Tỉ lệ: số nguyên phần vạn (basis points, 15% = 1500).

/** "35.000đ" */
export function formatVnd(amount: number): string {
  if (!Number.isInteger(amount)) throw new Error("Tiền phải là số nguyên");
  const sign = amount < 0 ? "-" : "";
  const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${digits}đ`;
}

/** amount × bps / 10000, làm tròn nửa lên (đến đồng). */
export function applyBps(amount: number, bps: number): number {
  if (!Number.isInteger(amount) || !Number.isInteger(bps)) throw new Error("Cần số nguyên");
  if (amount < 0 || bps < 0) throw new Error("Không nhận số âm");
  return Math.floor((amount * bps + 5000) / 10000);
}

/** "15%" / "0,8%" từ bps. */
export function formatBps(bps: number): string {
  const whole = Math.floor(bps / 100);
  const frac = bps % 100;
  if (frac === 0) return `${whole}%`;
  return `${whole},${String(frac).padStart(2, "0").replace(/0$/, "")}%`;
}
