"use client";

import { authClient } from "./auth-client";

export function SignOutButton() {
  return (
    <button
      type="button"
      className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 py-2 font-semibold text-gray-900 hover:bg-gray-50"
      onClick={async () => {
        await authClient.signOut();
        window.location.href = "/";
      }}
    >
      Đăng xuất
    </button>
  );
}
