"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { clearCartForOrder } from "@/lib/shop/cart";

const INTERVAL_MS = 2000;
const MAX_ATTEMPTS = 30;

/** Tømmer handlekurven når ordren er betalt. */
export function ClearCart({ orderId }: { orderId: string }) {
  React.useEffect(() => clearCartForOrder(orderId), [orderId]);
  return null;
}

/** Henter siden på nytt til webhooken har oppdatert ordren, i høyst ett minutt. */
export function OrderStatusPoller() {
  const router = useRouter();
  React.useEffect(() => {
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts >= MAX_ATTEMPTS) window.clearInterval(timer);
      router.refresh();
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}
