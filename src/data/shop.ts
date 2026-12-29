import type { DeliveryMethod } from "@/lib/shop/types";

/** Fast fraktpris i øre. */
export const SHIPPING_ORE = 7900;

/** Største antall av samme vare i én ordre. */
export const MAX_QUANTITY = 10;

/**
 * Betalingsmåter i Stripe Checkout. Legg til Vipps her når Stripe-kontoen har
 * fått tilgang. Betalingsmåten må også være slått på i Stripe Dashboard.
 */
export const PAYMENT_METHOD_TYPES = ["card"];

export const deliveryLabels: Record<DeliveryMethod, string> = {
  pickup: "Henting i Bergen",
  shipping: "Sending i posten",
};
