"use client";

import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger";

const variantClasses: Record<Variant, string> = {
  primary: "bg-blue-600 text-white hover:bg-blue-500",
  secondary: "border border-zinc-700 text-zinc-300 hover:bg-zinc-800",
  danger: "border border-red-900 text-red-300 hover:bg-red-950",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  busy?: boolean;
};

export function Button({ variant = "primary", busy = false, className = "", children, ...rest }: Props) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || busy}
      className={`rounded-md px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${className}`}
    >
      {children}
    </button>
  );
}
