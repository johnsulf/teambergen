"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { reorderProducts, setProductActive } from "@/app/actions/shop-admin";
import type { Product } from "@/lib/shop/types";
import { activeVariants, formatPrice } from "@/lib/shop/utils";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const moveButtonClass =
  "grid size-8 place-items-center border-2 border-border bg-card transition-colors hover:bg-primary disabled:opacity-30 disabled:hover:bg-card";

function stockSummary(product: Product): string {
  if (product.variants.length === 0) return "Uten varianter";
  const variants = activeVariants(product);
  if (variants.length === 0) return "Ingen aktive varianter";
  return variants
    .map((variant) => `${variant.name}: ${variant.stock ?? "ubegrenset"}`)
    .join(" · ");
}

export function ProductList({ products: initial }: { products: Product[] }) {
  const router = useRouter();
  const [products, setProducts] = React.useState(initial);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => setProducts(initial), [initial]);

  /** Viser endringen med en gang, og ruller tilbake hvis lagringen feiler. */
  const apply = (next: Product[], save: () => ReturnType<typeof reorderProducts>) => {
    const previous = products;
    setProducts(next);
    setError(null);
    startTransition(async () => {
      const result = await save();
      if (!result.ok) {
        setError(result.error);
        setProducts(previous);
        return;
      }
      router.refresh();
    });
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= products.length) return;
    const next = [...products];
    [next[index], next[target]] = [next[target], next[index]];
    apply(next, () => reorderProducts(next.map((p) => p.id)));
  };

  const toggle = (product: Product) => {
    const active = !product.active;
    apply(
      products.map((p) => (p.id === product.id ? { ...p, active } : p)),
      () => setProductActive(product.id, active),
    );
  };

  if (products.length === 0) {
    return (
      <div className="border-2 border-dashed border-border bg-background px-6 py-16 text-center">
        <p className="font-heading text-xl font-bold">Ingen produkter ennå</p>
        <p className="mt-2 text-muted-foreground">Legg inn det første produktet for å teste butikken.</p>
        <Button className="mt-6" render={<Link href="/admin/butikk/produkter/ny" />}>
          Nytt produkt
        </Button>
      </div>
    );
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 border-2 border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <ol className="divide-y-2 divide-border border-2 border-border bg-background shadow-sm" aria-busy={pending}>
        {products.map((product, index) => (
          <li key={product.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
            <div
              className={cn(
                "relative size-14 shrink-0 overflow-hidden border-2 border-border bg-secondary",
                !product.active && "opacity-50",
              )}
            >
              {product.image_url && (
                <Image src={product.image_url} alt="" fill sizes="3.5rem" className="object-cover" />
              )}
            </div>
            <Link href={`/admin/butikk/produkter/${product.id}`} className="group min-w-0 flex-1 basis-40">
              <p className="truncate font-bold decoration-2 underline-offset-4 group-hover:underline">
                {product.name}
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {formatPrice(product.price_ore)} <span aria-hidden>·</span> {stockSummary(product)}
              </p>
            </Link>
            <button
              type="button"
              onClick={() => toggle(product)}
              disabled={pending}
              aria-pressed={product.active}
              aria-label={product.active ? `Skjul ${product.name}` : `Vis ${product.name} i butikken`}
              className={cn(
                "w-24 border-2 border-border px-2 py-1 font-heading text-[0.65rem] font-semibold uppercase tracking-[0.16em] transition-colors disabled:opacity-60",
                product.active ? "bg-primary hover:bg-primary/70" : "bg-muted text-muted-foreground hover:bg-primary/30",
              )}
            >
              {product.active ? "Aktiv" : "Skjult"}
            </button>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => move(index, -1)}
                disabled={index === 0 || pending}
                aria-label={`Flytt ${product.name} opp`}
                className={moveButtonClass}
              >
                &uarr;
              </button>
              <button
                type="button"
                onClick={() => move(index, 1)}
                disabled={index === products.length - 1 || pending}
                aria-label={`Flytt ${product.name} ned`}
                className={moveButtonClass}
              >
                &darr;
              </button>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
