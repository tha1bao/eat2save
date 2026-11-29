"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

const inputCls =
  "mt-1 block w-full min-h-11 rounded-xl border border-gray-400 bg-white px-3 py-2 text-base text-gray-900 placeholder:text-gray-600 focus:border-brand-700";

export function Field({ label, hint, ...props }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-sm font-semibold text-gray-900">
        {label}
      </label>
      <input id={id} aria-describedby={hint ? `${id}-h` : undefined} className={inputCls} {...props} />
      {hint && (
        <p id={`${id}-h`} className="mt-1 text-xs text-gray-700">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextArea({ label, ...props }: { label: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-sm font-semibold text-gray-900">
        {label}
      </label>
      <textarea id={id} className={`${inputCls} min-h-24`} {...props} />
    </div>
  );
}

export function Select({ label, children, ...props }: { label: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <div className="mb-3">
      <label htmlFor={id} className="block text-sm font-semibold text-gray-900">
        {label}
      </label>
      <select id={id} className={inputCls} {...props}>
        {children}
      </select>
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: { variant?: "primary" | "secondary" | "danger" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = {
    primary: "bg-brand-700 text-white hover:bg-brand-800 disabled:bg-gray-500",
    secondary: "border border-brand-700 bg-white text-brand-800 hover:bg-brand-50 disabled:text-gray-600",
    danger: "bg-red-700 text-white hover:bg-red-800 disabled:bg-gray-500",
  }[variant];
  return (
    <button className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 font-semibold ${cls} ${className}`} {...props}>
      {children}
    </button>
  );
}

/** Thông báo lỗi/thành công đọc được bởi trình đọc màn hình. */
export function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  if (!children) return null;
  const cls = { error: "border-red-300 bg-red-50 text-red-900", success: "border-green-300 bg-green-50 text-green-900", info: "border-blue-300 bg-blue-50 text-blue-900" }[kind];
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`my-3 rounded-xl border px-3 py-2 text-sm ${cls}`}>
      {children}
    </p>
  );
}

export function BankFields({ value, onChange }: { value: { bankName: string; bankAccount: string; bankHolder: string }; onChange: (v: { bankName: string; bankAccount: string; bankHolder: string }) => void }) {
  return (
    <fieldset className="mb-2">
      <legend className="mb-2 text-sm font-semibold text-gray-900">Tài khoản nhận tiền hoàn</legend>
      <Field label="Ngân hàng" required value={value.bankName} onChange={(e) => onChange({ ...value, bankName: e.target.value })} placeholder="VD: Vietcombank" autoComplete="off" />
      <Field label="Số tài khoản" required inputMode="numeric" pattern="\d{6,20}" value={value.bankAccount} onChange={(e) => onChange({ ...value, bankAccount: e.target.value })} autoComplete="off" />
      <Field label="Tên chủ tài khoản" required value={value.bankHolder} onChange={(e) => onChange({ ...value, bankHolder: e.target.value })} autoComplete="off" />
    </fieldset>
  );
}
