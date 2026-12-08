// Giả lập SePay gọi webhook (không cần tài khoản SePay):
//   npm run sepay:mock E2SXXXXXXXX [số tiền]          → bản local (dev server phải đang chạy)
//   npm run sepay:mock E2SXXXXXXXX [số tiền] online   → bản online (APP_URL trong wrangler.jsonc)
// Số tiền mặc định lấy từ D1 (amount_due của đơn). Bản online cần API key đã đặt bằng
// `wrangler secret put SEPAY_WEBHOOK_API_KEY`, truyền qua biến môi trường SEPAY_WEBHOOK_API_KEY.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

function devVar(name: string): string {
  const text = readFileSync(".dev.vars", "utf8");
  const line = text.split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1).trim() : "";
}

function onlineUrl(): string {
  const m = readFileSync("wrangler.jsonc", "utf8").match(/"APP_URL"\s*:\s*"([^"]+)"/);
  if (!m?.[1]?.startsWith("https://")) {
    console.error("Không đọc được APP_URL https trong wrangler.jsonc");
    process.exit(1);
  }
  return m[1].replace(/\/$/, "");
}

async function main() {
  const args = process.argv.slice(2);
  const online = args.includes("online");
  const [codeArg, amountArg] = args.filter((a) => a !== "online");
  const code = (codeArg ?? "").toUpperCase();
  if (!/^E2S[0-9A-F]{8}$/.test(code)) {
    console.error("Cách dùng: npm run sepay:mock E2SXXXXXXXX [số tiền] [online]");
    process.exit(1);
  }

  const apiKey = online ? (process.env.SEPAY_WEBHOOK_API_KEY ?? "").trim() : devVar("SEPAY_WEBHOOK_API_KEY");
  if (!apiKey) {
    console.error(
      "Bản online cần API key đã đặt bằng `wrangler secret put SEPAY_WEBHOOK_API_KEY`.\n" +
        'PowerShell: $env:SEPAY_WEBHOOK_API_KEY="<chuỗi đó>"; npm run sepay:mock ' + code + " online",
    );
    process.exit(1);
  }

  let amount = Number(amountArg ?? NaN);
  if (!Number.isInteger(amount)) {
    // Gọi wrangler bằng node trực tiếp (không qua shell). `code` đã qua regex E2S + 8 hex nên an toàn.
    const out = execFileSync(
      process.execPath,
      [
        "node_modules/wrangler/bin/wrangler.js",
        "d1",
        "execute",
        "DB",
        online ? "--remote" : "--local",
        "--json",
        "--command",
        `SELECT amount_due FROM orders WHERE payment_code = '${code}'`,
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    const parsed = JSON.parse(out) as { results: { amount_due: number }[] }[];
    amount = parsed[0]?.results[0]?.amount_due ?? NaN;
    if (!Number.isInteger(amount)) {
      console.error(`Không tìm thấy đơn ${code} trong D1 ${online ? "online" : "local"}`);
      process.exit(1);
    }
  }

  const base = online ? onlineUrl() : `http://localhost:${process.env.PORT ?? "5173"}`;
  const payload = {
    id: Math.floor(Date.now() / 1000) * 1000 + Math.floor(Math.random() * 1000),
    gateway: "MBBank",
    transactionDate: new Date().toISOString().slice(0, 19).replace("T", " "),
    accountNumber: "0000000000",
    code,
    content: `${code} thanh toan Eat2Save`,
    transferType: "in",
    transferAmount: amount,
    referenceCode: `MOCK${Date.now()}`,
  };
  const res = await fetch(`${base}/api/webhooks/sepay`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Apikey ${apiKey}` },
    body: JSON.stringify(payload),
  });
  console.log(`Webhook ${res.status}: ${await res.text()} (đơn ${code}, ${amount}đ, ${online ? "online" : "local"})`);
}

void main();
