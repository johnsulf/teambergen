"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { setOrderFulfilled } from "@/app/actions/shop-admin";
import { Button } from "@/components/ui/button";

export function FulfillButton({
  orderId,
  fulfilled,
  label,
}: {
  orderId: string;
  fulfilled: boolean;
  label: string;
}) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const toggle = () => {
    setError(null);
    startTransition(async () => {
      const result = await setOrderFulfilled(orderId, !fulfilled);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="grid justify-items-start gap-2">
      <Button variant={fulfilled ? "outline" : "default"} onClick={toggle} disabled={pending}>
        {pending ? "Lagrer…" : fulfilled ? "Angre levering" : label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
