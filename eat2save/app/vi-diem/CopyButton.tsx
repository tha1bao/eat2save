"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-2">
      <button
        type="button"
        className="min-h-11 rounded-xl border border-brand-700 bg-white px-4 font-semibold text-brand-800 hover:bg-brand-50"
        onClick={async () => {
          await navigator.clipboard?.writeText(text).catch(() => {});
          setDone(true);
        }}
      >
        Sao chép link giới thiệu
      </button>
      <span role="status" className="ml-2 text-sm text-gray-800">
        {done ? "Đã sao chép!" : ""}
      </span>
    </div>
  );
}
