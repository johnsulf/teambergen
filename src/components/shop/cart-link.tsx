"use client";

import Link from "next/link";
import { useCart } from "@/lib/shop/cart";
import { cn } from "@/lib/utils";

export function CartLink({ className }: { className?: string }) {
  const count = (useCart() ?? []).reduce((sum, line) => sum + line.quantity, 0);
  return (
    <Link
      href="/butikk/handlekurv"
      className={cn(
        "inline-flex shrink-0 items-center gap-2 text-sm font-semibold decoration-primary decoration-4 underline-offset-4 hover:underline",
        className,
      )}
    >
      Handlekurv
      <span
        className={cn(
          "grid h-6 min-w-6 place-items-center border-2 border-border px-1 text-xs tabular-nums",
          count > 0 && "bg-primary",
        )}
      >
        {count}
      </span>
    </Link>
  );
}
