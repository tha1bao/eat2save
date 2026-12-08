import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { devMailbox } from "@/src/lib/data/outbox";
import { formatVnDateTime } from "@/src/lib/rules/time";
import { devMailboxEnabled, getDb } from "@/src/lib/server/context";
import { Card, Page } from "@/src/components/ui";

export const dynamic = "force-dynamic";

// Hộp thư local: chỉ bật khi APP_URL là localhost và chưa cấu hình EMAIL_FROM_DOMAIN.
export default async function DevMailbox() {
  if (!devMailboxEnabled((await headers()).get("host"))) notFound();
  const mails = await devMailbox(getDb());
  return (
    <Page title="Hộp thư local (dev)">
      <p className="mb-3 text-sm text-gray-800">Trang này chỉ có khi chạy local và chưa có domain gửi email. Production sẽ gửi thật qua Cloudflare Email Sending.</p>
      <ul className="space-y-3">
        {mails.map((m) => (
          <li key={m.id}>
            <Card>
              <p className="text-sm text-gray-700">
                {formatVnDateTime(m.createdAt)} · tới {m.to} · {m.status}
              </p>
              <p className="font-bold">{m.subject}</p>
              <iframe title={m.subject} srcDoc={m.html} sandbox="allow-top-navigation-by-user-activation allow-popups" className="mt-2 h-72 w-full rounded-lg border" />
            </Card>
          </li>
        ))}
      </ul>
    </Page>
  );
}
