"use client";

export type ApiResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string; status: number };

export async function api<T = unknown>(url: string, method: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string; message?: string };
    if (!res.ok) return { ok: false, error: data.error ?? data.message ?? "Đã có lỗi xảy ra", status: res.status };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Không kết nối được máy chủ, kiểm tra mạng và thử lại", status: 0 };
  }
}

export const post = <T = unknown>(url: string, body?: unknown) => api<T>(url, "POST", body ?? {});

export async function uploadImage(file: File, purpose: "deal" | "store" | "complaint"): Promise<ApiResult<{ key: string }>> {
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "Ảnh tối đa 2 MB", status: 400 };
  const fd = new FormData();
  fd.append("file", file);
  try {
    const res = await fetch(`/api/uploads?purpose=${purpose}`, { method: "POST", body: fd, credentials: "same-origin" });
    const data = (await res.json().catch(() => ({}))) as { key?: string; error?: string };
    if (!res.ok || !data.key) return { ok: false, error: data.error ?? "Tải ảnh thất bại", status: res.status };
    return { ok: true, data: { key: data.key } };
  } catch {
    return { ok: false, error: "Không tải được ảnh", status: 0 };
  }
}
