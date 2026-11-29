"use client";

import { useState } from "react";
import { post } from "@/src/components/client-api";
import { Alert, Button } from "@/src/components/form";

export function MerchantCancel({ orderId }: { orderId: string }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  if (!confirm)
    return (
      <Button type="button" variant="secondary" className="mt-2" onClick={() => setConfirm(true)}>
        Hủy đơn (hết hàng)
      </Button>
    );
  return (
    <div className="mt-2">
      <p className="text-sm text-gray-900">Khách được hoàn 100%. Số lần hủy của quán sẽ tăng, hủy nhiều có thể bị khóa quán.</p>
      <div className="mt-2 flex gap-2">
        <Button
          type="button"
          variant="danger"
          onClick={async () => {
            const r = await post(`/api/merchant/orders/${orderId}/cancel`);
            if (r.ok) window.location.reload();
            else setError(r.error);
          }}
        >
          Xác nhận hủy
        </Button>
        <Button type="button" variant="secondary" onClick={() => setConfirm(false)}>
          Không
        </Button>
      </div>
      <Alert kind="error">{error}</Alert>
    </div>
  );
}
