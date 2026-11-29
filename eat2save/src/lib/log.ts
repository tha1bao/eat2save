// logSafe(): ghi log có che dữ liệu nhạy cảm (email, SĐT, STK, mã lấy hàng, mã thanh toán…).
// Không dùng console.log trực tiếp ở nơi khác (CLAUDE.md, L-13).

const SENSITIVE_KEYS = /^(email|to|phone|sdt|bankaccount|bank_account|accountnumber|account_number|stk|pickupcode|pickup_code|password|token|secret|apikey|authorization|content|cookie)$/i;

export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

export function maskDigits(value: string): string {
  const s = value.replace(/\s+/g, "");
  if (s.length <= 6) return "*".repeat(s.length);
  return `${s.slice(0, 3)}${"*".repeat(s.length - 6)}${s.slice(-3)}`;
}

function maskByKey(key: string, value: unknown): unknown {
  if (typeof value !== "string") return "[đã che]";
  const k = key.toLowerCase();
  if (k === "email" || k === "to") return maskEmail(value);
  if (/phone|sdt|account|stk/.test(k)) return maskDigits(value);
  return "[đã che]";
}

const EMAIL_RE = /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*(@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const PHONE_RE = /\b(0\d{2})\d{4,5}(\d{3})\b/g;
const LONG_DIGITS_RE = /\b(\d{3})\d{4,}(\d{3})\b/g;

export function maskString(s: string): string {
  return s
    .replace(EMAIL_RE, "$1***$2")
    .replace(PHONE_RE, (_m, a: string, b: string) => `${a}****${b}`)
    .replace(LONG_DIGITS_RE, (m, a: string, b: string) => `${a}${"*".repeat(m.length - 6)}${b}`);
}

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[…]";
  if (typeof value === "string") return maskString(value);
  if (value instanceof Error) return { name: value.name, message: maskString(value.message) };
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEYS.test(k) ? maskByKey(k, v) : redact(v, depth + 1);
    }
    return out;
  }
  return value;
}

type Level = "info" | "warn" | "error";

export function logSafe(message: string, data?: unknown, level: Level = "info"): void {
  const line = data === undefined ? maskString(message) : `${maskString(message)} ${JSON.stringify(redact(data))}`;
  // eslint-disable-next-line no-console
  (level === "error" ? console.error : level === "warn" ? console.warn : console.info)(line);
}
