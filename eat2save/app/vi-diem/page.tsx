import { myWallet } from "@/src/lib/data/points";
import { getSettings } from "@/src/lib/data/settings";
import { formatVnd } from "@/src/lib/rules/money";
import { formatVnDate } from "@/src/lib/rules/time";
import { appUrl, getDb } from "@/src/lib/server/context";
import { requirePageActor } from "@/src/lib/server/page";
import { Card, Page, Stat } from "@/src/components/ui";
import { CopyButton } from "@/src/components/CopyButton";

export const dynamic = "force-dynamic";

const KIND: Record<string, string> = { earn: "Tích điểm", referral: "Thưởng giới thiệu", redeem: "Dùng điểm", return: "Trả lại điểm", clawback: "Trừ lại điểm", expire: "Hết hạn" };

export default async function Wallet() {
  const actor = await requirePageActor("/vi-diem");
  const db = getDb();
  const settings = await getSettings(db);
  const w = await myWallet(db, actor, settings);
  const link = w.referralCode ? appUrl(`/dang-ky?ref=${w.referralCode}`) : "";
  return (
    <Page width="default" title="Rescue Points & giới thiệu bạn">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Điểm hiện có" value={w.balance} />
        <Stat label="Hết hạn" value={w.expiresAt ? formatVnDate(w.expiresAt) : "—"} />
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
      <Card>
        <h2 className="font-bold">Cách tích & dùng điểm</h2>
        <ul className="mt-2 list-inside list-disc text-sm text-gray-900">
          <li>Cứ 1.000đ thanh toán được {settings.pointsPerThousand} điểm khi bạn đã lấy hàng.</li>
          <li>
            {settings.pointsBlock} điểm = giảm {formatVnd(settings.pointsBlockValue)}, tối đa {settings.pointsMaxBps / 100}% giá trị đơn.
          </li>
          <li>Điểm hết hạn nếu {settings.pointsExpiryMonths} tháng liền không tích thêm điểm.</li>
        </ul>
      </Card>
      <Card>
        <h2 className="font-bold">Giới thiệu bạn bè</h2>
        <p className="mt-1 text-sm text-gray-900">
          Bạn nhận <b>{settings.referralReward} điểm</b> khi bạn bè lấy đơn đầu tiên. Bạn bè được voucher đơn đầu {formatVnd(settings.firstOrderVoucher)}.
        </p>
        {w.referralCode && (
          <>
            <p className="mt-3">
              Mã của bạn: <span className="font-mono text-2xl font-bold tracking-widest text-brand-900">{w.referralCode}</span>
            </p>
            <div className="mt-2">
              <CopyButton text={link} label="Sao chép link giới thiệu" />
            </div>
          </>
        )}
        <p className="mt-2 text-sm text-gray-800">Đã giới thiệu thành công: {w.successfulReferrals} người</p>
      </Card>
      </div>
      <h2 className="mb-2 mt-6 text-xl font-bold">Lịch sử điểm</h2>
      <Card>
        {w.history.length === 0 ? (
          <p className="text-gray-800">Chưa có giao dịch điểm.</p>
        ) : (
          <table className="w-full text-sm">
            <caption className="sr-only">Lịch sử điểm</caption>
            <thead>
              <tr className="text-left text-gray-700">
                <th scope="col" className="py-1">Ngày</th>
                <th scope="col">Loại</th>
                <th scope="col" className="text-right">Điểm</th>
              </tr>
            </thead>
            <tbody>
              {w.history.map((h) => (
                <tr key={h.id} className="border-t">
                  <td className="py-1">{formatVnDate(h.createdAt)}</td>
                  <td>{KIND[h.kind] ?? h.kind}</td>
                  <td className={`text-right font-semibold ${h.delta > 0 ? "text-brand-800" : "text-red-800"}`}>{h.delta > 0 ? `+${h.delta}` : h.delta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </Page>
  );
}
