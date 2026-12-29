"use server";

import { requireEditor } from "@/lib/auth";
import { dbError, run } from "@/lib/cms/actions";
import { SLUG_PATTERN } from "@/lib/cms/utils";
import { UUID_PATTERN } from "@/lib/shop/utils";
import { createAdminClient } from "@/lib/supabase/admin";

export interface VariantInput {
  /** Lages i skjemaet, også for nye varianter. */
  id: string;
  name: string;
  /** null = ubegrenset */
  stock: number | null;
  /** Lageret skrives bare når redaktøren har endret det. */
  stockChanged: boolean;
  active: boolean;
}

export interface ProductInput {
  id?: string;
  name: string;
  slug: string;
  description: string;
  priceOre: number;
  imageUrl: string | null;
  active: boolean;
  variants: VariantInput[];
}

export async function saveProduct(input: ProductInput) {
  return run<{ id: string }>(async () => {
    const name = input.name.trim();
    const slug = input.slug.trim();
    if (!name) throw new Error("Produktet må ha et navn.");
    if (!SLUG_PATTERN.test(slug)) {
      throw new Error("Adressen kan bare inneholde a–z, 0–9 og bindestrek.");
    }
    if (!Number.isInteger(input.priceOre) || input.priceOre < 300) {
      throw new Error("Prisen må være minst 3 kroner.");
    }

    const variants = input.variants.map((variant, index) => ({
      ...variant,
      name: variant.name.trim(),
      sort_order: index + 1,
    }));
    const names = new Set<string>();
    for (const variant of variants) {
      if (!UUID_PATTERN.test(variant.id)) throw new Error("Ugyldig variant.");
      if (!variant.name) throw new Error("Alle varianter må ha et navn.");
      if (names.has(variant.name.toLowerCase())) {
        throw new Error(`Varianten «${variant.name}» finnes to ganger.`);
      }
      names.add(variant.name.toLowerCase());
      if (variant.stock !== null && (!Number.isInteger(variant.stock) || variant.stock < 0)) {
        throw new Error(`Lageret for «${variant.name}» må være et heltall fra 0 og oppover.`);
      }
    }

    const { supabase } = await requireEditor();
    const fields = {
      name,
      slug,
      description: input.description.trim(),
      price_ore: input.priceOre,
      image_url: input.imageUrl || null,
      active: input.active,
    };

    let productId: string;
    if (input.id) {
      const { error } = await supabase.from("products").update(fields).eq("id", input.id);
      if (error) throw dbError(error);
      productId = input.id;
    } else {
      // Nye produkter legges sist.
      const { data: last } = await supabase
        .from("products")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { data, error } = await supabase
        .from("products")
        .insert({ ...fields, sort_order: (last?.sort_order ?? 0) + 1 })
        .select("id")
        .single();
      if (error) throw dbError(error);
      productId = data.id;
    }

    try {
      const { data: existing, error } = await supabase
        .from("product_variants")
        .select("id")
        .eq("product_id", productId);
      if (error) throw dbError(error);
      const existingIds = new Set((existing ?? []).map((row) => row.id as string));

      const added = variants.filter((variant) => !existingIds.has(variant.id));
      if (added.length > 0) {
        const { error: insertError } = await supabase.from("product_variants").insert(
          added.map(({ id, name, stock, active, sort_order }) => ({
            id,
            product_id: productId,
            name,
            stock,
            active,
            sort_order,
          })),
        );
        if (insertError) throw dbError(insertError);
      }

      // Lageret kan ha gått ned mens skjemaet sto åpent. Derfor røres det bare
      // når redaktøren faktisk har endret tallet.
      const results = await Promise.all(
        variants
          .filter((variant) => existingIds.has(variant.id))
          .map(({ id, name, stock, stockChanged, active, sort_order }) =>
            supabase
              .from("product_variants")
              .update({ name, active, sort_order, ...(stockChanged ? { stock } : {}) })
              .eq("id", id)
              .eq("product_id", productId),
          ),
      );
      const failed = results.find((result) => result.error);
      if (failed?.error) throw dbError(failed.error);
    } catch (error) {
      // Et nytt produkt uten variantene sine skal ikke bli liggende.
      if (!input.id) await supabase.from("products").delete().eq("id", productId);
      throw error;
    }

    return { id: productId };
  });
}

export async function setProductActive(id: string, active: boolean) {
  return run(async () => {
    const { supabase } = await requireEditor();
    const { error } = await supabase.from("products").update({ active }).eq("id", id);
    if (error) throw dbError(error);
  });
}

/** Lagrer ny rekkefølge. ids er produktene i ønsket rekkefølge. */
export async function reorderProducts(ids: string[]) {
  return run(async () => {
    const { supabase } = await requireEditor();
    const results = await Promise.all(
      ids.map((id, index) =>
        supabase.from("products").update({ sort_order: index + 1 }).eq("id", id),
      ),
    );
    const failed = results.find((result) => result.error);
    if (failed?.error) throw dbError(failed.error);
  });
}

/** Markerer en betalt ordre som levert, eller angrer det. */
export async function setOrderFulfilled(id: string, fulfilled: boolean) {
  return run(async () => {
    await requireEditor();
    // Ordrer kan bare skrives med service role, derfor sjekkes tilgangen over.
    const { data, error } = await createAdminClient()
      .from("orders")
      .update({ status: fulfilled ? "fulfilled" : "paid" })
      .eq("id", id)
      .eq("status", fulfilled ? "paid" : "fulfilled")
      .select("id");
    if (error) throw dbError(error);
    if (data.length === 0) {
      throw new Error("Ordren har fått ny status. Last siden på nytt.");
    }
  });
}
