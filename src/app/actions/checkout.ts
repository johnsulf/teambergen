"use server";

import { headers } from "next/headers";
import { siteConfig } from "@/data/site";
import { MAX_QUANTITY, PAYMENT_METHOD_TYPES, SHIPPING_ORE, deliveryLabels } from "@/data/shop";
import { run } from "@/lib/cms/actions";
import { requireShopAccess } from "@/lib/shop/access";
import { fetchActiveProducts } from "@/lib/shop/data";
import { getStripe } from "@/lib/shop/stripe";
import type { CartLine, DeliveryMethod, Product } from "@/lib/shop/types";
import { UUID_PATTERN } from "@/lib/shop/utils";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_LINES = 50;
// Stripe krever minst 30 minutter. Kort levetid gjør det mindre sannsynlig at
// en vare blir utsolgt mens noen står i kassen.
const SESSION_LIFETIME_SECONDS = 31 * 60;

interface OrderLine {
  product_id: string;
  variant_id: string | null;
  product_name: string;
  variant_name: string | null;
  unit_price_ore: number;
  quantity: number;
}

/** Kurven kommer fra nettleseren, så formen må sjekkes. Like linjer slås sammen. */
function parseCart(input: unknown): CartLine[] {
  if (!Array.isArray(input) || input.length === 0) throw new Error("Handlekurven er tom.");
  if (input.length > MAX_LINES) throw new Error("Handlekurven har for mange varer.");

  const lines = new Map<string, CartLine>();
  for (const raw of input as (Partial<CartLine> | null)[]) {
    const { productId, variantId = null, quantity } = raw ?? {};
    if (
      typeof productId !== "string" ||
      !UUID_PATTERN.test(productId) ||
      (variantId !== null && (typeof variantId !== "string" || !UUID_PATTERN.test(variantId))) ||
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      throw new Error("Handlekurven er ugyldig. Fjern varene og legg dem inn på nytt.");
    }
    const key = `${productId}:${variantId ?? ""}`;
    lines.set(key, {
      productId,
      variantId,
      quantity: quantity + (lines.get(key)?.quantity ?? 0),
    });
  }
  return [...lines.values()];
}

/** Slår opp navn, pris og lager i databasen for hver linje i kurven. */
function toOrderLines(cart: CartLine[], products: Product[]): OrderLine[] {
  const byId = new Map(products.map((product) => [product.id, product]));

  return cart.map(({ productId, variantId, quantity }) => {
    const product = byId.get(productId);
    if (!product) throw new Error("En vare i handlekurven er ikke lenger til salgs. Fjern den og prøv igjen.");

    const variant = product.variants.find((v) => v.id === variantId && v.active);
    if (product.variants.length > 0 ? !variant : variantId !== null) {
      throw new Error(`Varianten du valgte av «${product.name}» er ikke lenger til salgs.`);
    }

    const label = variant ? `${product.name} (${variant.name})` : product.name;
    if (quantity > MAX_QUANTITY) {
      throw new Error(`Du kan kjøpe høyst ${MAX_QUANTITY} av «${label}».`);
    }
    if (variant && variant.stock !== null && variant.stock < quantity) {
      throw new Error(
        variant.stock === 0
          ? `«${label}» er utsolgt.`
          : `Det er bare ${variant.stock} igjen av «${label}».`,
      );
    }

    return {
      product_id: product.id,
      variant_id: variant?.id ?? null,
      product_name: product.name,
      variant_name: variant?.name ?? null,
      unit_price_ore: product.price_ore,
      quantity,
    };
  });
}

async function createSession(
  lines: OrderLine[],
  products: Product[],
  delivery: DeliveryMethod,
): Promise<string> {
  const stripe = getStripe();
  const supabase = createAdminClient();
  const origin = (await headers()).get("origin") ?? siteConfig.url;
  const images = new Map(products.map((product) => [product.id, product.image_url]));

  const shippingOre = delivery === "shipping" ? SHIPPING_ORE : 0;
  const itemsOre = lines.reduce((sum, line) => sum + line.unit_price_ore * line.quantity, 0);

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      delivery_method: delivery,
      shipping_ore: shippingOre,
      total_ore: itemsOre + shippingOre,
    })
    .select("id")
    .single();
  if (orderError) throw orderError;
  const orderId = order.id as string;

  let sessionId: string | undefined;
  try {
    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(lines.map((line) => ({ ...line, order_id: orderId })));
    if (itemsError) throw itemsError;

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: "nb",
      allowed_payment_method_types: PAYMENT_METHOD_TYPES,
      line_items: lines.map((line) => {
        const image = images.get(line.product_id);
        return {
          quantity: line.quantity,
          price_data: {
            currency: "nok",
            unit_amount: line.unit_price_ore,
            product_data: {
              name: line.variant_name
                ? `${line.product_name} (${line.variant_name})`
                : line.product_name,
              ...(image?.startsWith("https://") ? { images: [image] } : {}),
            },
          },
        };
      }),
      phone_number_collection: { enabled: true },
      ...(delivery === "shipping"
        ? {
            // Navnet samles inn sammen med adressen.
            shipping_address_collection: { allowed_countries: ["NO" as const] },
            shipping_options: [
              {
                shipping_rate_data: {
                  type: "fixed_amount" as const,
                  display_name: deliveryLabels.shipping,
                  fixed_amount: { amount: SHIPPING_ORE, currency: "nok" },
                },
              },
            ],
          }
        : { name_collection: { individual: { enabled: true } } }),
      metadata: { order_id: orderId },
      payment_intent_data: { metadata: { order_id: orderId } },
      expires_at: Math.floor(Date.now() / 1000) + SESSION_LIFETIME_SECONDS,
      success_url: `${origin}/butikk/takk?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/butikk/handlekurv`,
    });
    sessionId = session.id;
    if (!session.url) throw new Error("Stripe returnerte ingen betalingslenke.");

    const { error: updateError } = await supabase
      .from("orders")
      .update({ stripe_checkout_session_id: session.id })
      .eq("id", orderId);
    if (updateError) throw updateError;

    return session.url;
  } catch (error) {
    // Kunden kommer aldri til betaling, så ordren og sesjonen skal ikke bli hengende.
    await supabase.from("orders").update({ status: "cancelled" }).eq("id", orderId);
    if (sessionId) await stripe.checkout.sessions.expire(sessionId).catch(() => undefined);
    throw error;
  }
}

/** Validerer kurven, oppretter en ventende ordre og returnerer lenken til Stripe Checkout. */
export async function startCheckout(cart: CartLine[], delivery: DeliveryMethod) {
  return run<{ url: string }>(async () => {
    await requireShopAccess();
    if (delivery !== "pickup" && delivery !== "shipping") {
      throw new Error("Velg henting eller sending.");
    }
    const parsed = parseCart(cart);

    let products: Product[];
    try {
      products = await fetchActiveProducts();
    } catch (error) {
      console.error("[butikk] Klarte ikke å hente produkter til kassen:", error);
      throw new Error("Klarte ikke å sjekke handlekurven. Prøv igjen om litt.");
    }
    const lines = toOrderLines(parsed, products);

    try {
      return { url: await createSession(lines, products, delivery) };
    } catch (error) {
      // Detaljene hører hjemme i loggen, ikke hos kunden.
      console.error("[butikk] Klarte ikke å starte betalingen:", error);
      throw new Error("Klarte ikke å starte betalingen. Prøv igjen om litt.");
    }
  });
}
