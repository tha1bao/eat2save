// Giả lập SePay gọi webhook khi chạy local: npm run sepay:mock E2SXXXXXXXX [số tiền]
// Số tiền mặc định lấy từ DB local (amount_due của đơn).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

function devVar(name: string): string {
  const text = readFileSync(".dev.vars", "utf8");
  const line = text.split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).trim() : "";
}

async function main() {
  const code = (process.argv[2] ?? "").toUpperCase();
  if (!/^E2S[0-9A-F]{8}$/.test(code)) {
    console.error("Cách dùng: npm run sepay:mock E2SXXXXXXXX [số tiền]");
    process.exit(1);
  }
  let amount = Number(process.argv[3] ?? NaN);
  if (!Number.isInteger(amount)) {
    // Gọi wrangler bằng node trực tiếp (không qua shell). `code` đã qua regex E2S + 8 hex nên an toàn.
    const out = execFileSync(
      process.execPath,
      ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", "--local", "--json", "--command", `SELECT amount_due FROM orders WHERE payment_code = '${code}'`],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    const parsed = JSON.parse(out) as { results: { amount_due: number }[] }[];
    amount = parsed[0]?.results[0]?.amount_due ?? NaN;
    if (!Number.isInteger(amount)) {
      console.error(`Không tìm thấy đơn ${code} trong D1 local`);
      process.exit(1);
    }
  }
  const port = process.env.PORT ?? "5173";
  const payload = {
    id: Math.floor(Date.now() / 1000) * 1000 + Math.floor(Math.random() * 1000),
    gateway: "MBBank",
    transactionDate: new Date().toISOString().slice(0, 19).replace("T", " "),
    accountNumber: "0000000000",
    code,
    content: `${code} thanh toan EatTwoSave`,
    transferType: "in",
    transferAmount: amount,
    referenceCode: `MOCK${Date.now()}`,
  };
  const res = await fetch(`http://localhost:${port}/api/webhooks/sepay`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Apikey ${devVar("SEPAY_WEBHOOK_API_KEY")}` },
    body: JSON.stringify(payload),
  });
  console.log(`Webhook ${res.status}: ${await res.text()} (đơn ${code}, ${amount}đ)`);
}

void main();
