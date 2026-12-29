import "server-only";

import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/env";
import type { OrderReceipt, Product } from "./types";

export const PRODUCT_COLUMNS =
  "id, slug, name, description, price_ore, image_url, active, sort_order, variants:product_variants(id, name, stock, active, sort_order)";

export const ORDER_ITEM_COLUMNS =
  "items:order_items(id, product_name, variant_name, unit_price_ore, quantity)";

/** Sorterer variantene, siden rekkefølgen på nestede rader ikke er garantert. */
export function mapProduct(row: unknown): Product {
  const product = row as Product;
  return {
    ...product,
    variants: [...product.variants].sort((a, b) => a.sort_order - b.sort_order),
  };
}

/**
 * Henter aktive produkter uten cache, slik at pris og lager alltid er ferske.
 * Kaster ved feil. Sider bør bruke getActiveProducts().
 */
export async function fetchActiveProducts(): Promise<Product[]> {
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("active", true)
    .order("sort_order")
    .order("name");
  if (error) throw error;
  return (data ?? []).map(mapProduct);
}

export const getActiveProducts = cache(async (): Promise<Product[]> => {
  if (!isSupabaseConfigured) return [];
  try {
    return await fetchActiveProducts();
  } catch (error) {
    console.error("[butikk] Klarte ikke å hente produkter:", error);
    return [];
  }
});

export async function getActiveProduct(slug: string): Promise<Product | null> {
  return (await getActiveProducts()).find((product) => product.slug === slug) ?? null;
}

/** Slår opp ordren bak en Checkout-sesjon. Sesjons-id-en er hemmelig nok til å gi innsyn. */
export async function getOrderReceipt(sessionId: string): Promise<OrderReceipt | null> {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) return null;
  const { data, error } = await createAdminClient()
    .from("orders")
    .select(`id, status, delivery_method, shipping_ore, total_ore, ${ORDER_ITEM_COLUMNS}`)
    .eq("stripe_checkout_session_id", sessionId)
    .maybeSingle();
  if (error) throw new Error(`Klarte ikke å hente ordren: ${error.message}`);
  return data as unknown as OrderReceipt | null;
}
