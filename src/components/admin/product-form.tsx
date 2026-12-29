"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveProduct } from "@/app/actions/shop-admin";
import type { Product } from "@/lib/shop/types";
import { formatPrice, parsePrice } from "@/lib/shop/utils";
import { slugify } from "@/lib/cms/utils";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ImageField } from "@/components/cms/image-field";
import { MarkdownEditor } from "@/components/cms/markdown-editor";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface VariantDraft {
  id: string;
  name: string;
  /** Tom tekst = ubegrenset */
  stock: string;
  /** Lageret da skjemaet ble åpnet. undefined for nye varianter. */
  initialStock?: string;
  active: boolean;
}

function toVariantDrafts(product?: Product): VariantDraft[] {
  return (product?.variants ?? []).map((variant) => {
    const stock = variant.stock === null ? "" : String(variant.stock);
    return { id: variant.id, name: variant.name, stock, initialStock: stock, active: variant.active };
  });
}

export function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const [name, setName] = React.useState(product?.name ?? "");
  const [slug, setSlug] = React.useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = React.useState(Boolean(product));
  const [price, setPrice] = React.useState(
    product ? String(product.price_ore / 100).replace(".", ",") : "",
  );
  const [description, setDescription] = React.useState(product?.description ?? "");
  const [image, setImage] = React.useState<string | null>(product?.image_url ?? null);
  const [active, setActive] = React.useState(product?.active ?? false);
  const [variants, setVariants] = React.useState<VariantDraft[]>(() => toVariantDrafts(product));
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const priceOre = parsePrice(price);

  const updateVariant = (id: string, change: Partial<VariantDraft>) =>
    setVariants((list) => list.map((v) => (v.id === id ? { ...v, ...change } : v)));

  const addVariant = () =>
    setVariants((list) => [
      ...list,
      { id: crypto.randomUUID(), name: "", stock: "", active: true },
    ]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (priceOre === null) {
      setError("Skriv prisen i kroner, for eksempel 299 eller 299,50.");
      return;
    }
    startTransition(async () => {
      const result = await saveProduct({
        id: product?.id,
        name,
        slug,
        description,
        priceOre,
        imageUrl: image,
        active,
        variants: variants.map((variant) => ({
          id: variant.id,
          name: variant.name,
          stock: variant.stock === "" ? null : Number(variant.stock),
          stockChanged: variant.stock !== variant.initialStock,
          active: variant.active,
        })),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Listen hentes alltid fersk. router.refresh() rett etter push() får
      // navigeringen til å henge.
      router.push("/admin/butikk/produkter");
    });
  };

  return (
    <form onSubmit={submit}>
      <Link
        href="/admin/butikk/produkter"
        className="text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        &larr; Alle produkter
      </Link>
      <div className="mt-4">
        <AdminPageHeader
          title={product ? product.name : "Nytt produkt"}
          actions={
            product?.active && (
              <Button variant="outline" render={<Link href={`/butikk/${product.slug}`} target="_blank" />}>
                Se i butikken
              </Button>
            )
          }
        />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="grid content-start gap-8">
          <section className="grid gap-6 border-2 border-border bg-background p-5 shadow-sm md:p-6">
            <Field label="Navn" htmlFor="product-name">
              <Input
                id="product-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
                required
              />
            </Field>
            <div className="grid gap-6 sm:grid-cols-2">
              <Field
                label="Pris i kroner"
                htmlFor="product-price"
                hint={priceOre === null ? "For eksempel 299 eller 299,50." : `Vises som ${formatPrice(priceOre)}.`}
              >
                <Input
                  id="product-price"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </Field>
              <Field label="Adresse" htmlFor="product-slug" hint={`/butikk/${slug || "…"}`}>
                <Input
                  id="product-slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  onBlur={() => setSlug((s) => slugify(s))}
                  required
                />
              </Field>
            </div>
            <Field label="Beskrivelse" htmlFor="product-description">
              <MarkdownEditor id="product-description" value={description} onChange={setDescription} rows={8} />
            </Field>
          </section>

          <section className="border-2 border-border bg-background p-5 shadow-sm md:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight">Varianter</h2>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  For eksempel størrelser. La lageret stå tomt for ubegrenset. Et produkt uten
                  varianter har ingen lagerstyring.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={addVariant}>
                Legg til variant
              </Button>
            </div>

            {variants.length > 0 && (
              <ul className="mt-6 grid gap-3">
                {variants.map((variant) => (
                  <li key={variant.id} className="flex flex-wrap items-center gap-3">
                    <Input
                      aria-label="Navn på varianten"
                      placeholder="Navn, f.eks. M"
                      value={variant.name}
                      onChange={(e) => updateVariant(variant.id, { name: e.target.value })}
                      className={cn("min-w-32 flex-1", !variant.active && "text-muted-foreground")}
                      required
                    />
                    <Input
                      aria-label={`Lager for ${variant.name || "ny variant"}`}
                      placeholder="Ubegrenset"
                      inputMode="numeric"
                      value={variant.stock}
                      onChange={(e) =>
                        updateVariant(variant.id, { stock: e.target.value.replace(/\D/g, "").slice(0, 6) })
                      }
                      className="w-32"
                    />
                    {variant.initialStock === undefined ? (
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-24 text-destructive"
                        onClick={() => setVariants((list) => list.filter((v) => v.id !== variant.id))}
                      >
                        Fjern
                      </Button>
                    ) : (
                      <label className="flex w-24 cursor-pointer items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={variant.active}
                          onChange={(e) => updateVariant(variant.id, { active: e.target.checked })}
                          className="size-4 accent-foreground"
                        />
                        Aktiv
                      </label>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-6">
          <section className="border-2 border-border bg-background p-4 shadow-sm">
            <Field label="Bilde" hint="Vises kvadratisk i butikken.">
              <ImageField value={image} onChange={setImage} folder="butikk" aspect="square" />
            </Field>
          </section>

          <section className="grid gap-4 border-2 border-border bg-background p-4 shadow-sm">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="mt-0.5 size-4 accent-foreground"
              />
              <span className="text-sm">
                <span className="font-semibold">Aktiv</span>
                <br />
                <span className="text-muted-foreground">Produktet vises og kan kjøpes i butikken.</span>
              </span>
            </label>
            <Button type="submit" size="lg" disabled={pending || !name.trim() || !slug}>
              {pending ? "Lagrer…" : product ? "Lagre endringer" : "Opprett produkt"}
            </Button>
            {error && (
              <p role="alert" className="border-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
          </section>
        </aside>
      </div>
    </form>
  );
}
