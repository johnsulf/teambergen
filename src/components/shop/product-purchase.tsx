"use client";

import * as React from "react";
import Link from "next/link";
import { MAX_QUANTITY } from "@/data/shop";
import { addToCart, useCart } from "@/lib/shop/cart";
import type { Product } from "@/lib/shop/types";
import { activeVariants, isSoldOut } from "@/lib/shop/utils";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { QuantityStepper } from "./quantity-stepper";

const LOW_STOCK = 5;

/** Valg av variant og antall på produktsiden. */
export function ProductPurchase({ product }: { product: Product }) {
  const variants = activeVariants(product);
  const inStock = variants.filter((variant) => variant.stock !== 0);
  const cart = useCart();
  // Finnes det bare ett valg, er det allerede tatt.
  const [variantId, setVariantId] = React.useState<string | null>(
    inStock.length === 1 ? inStock[0].id : null,
  );
  const [quantity, setQuantity] = React.useState(1);
  const [added, setAdded] = React.useState(false);

  const variant = variants.find((v) => v.id === variantId) ?? null;
  const inCart =
    cart?.find((line) => line.productId === product.id && line.variantId === variantId)?.quantity ?? 0;
  const available = Math.min(variant?.stock ?? MAX_QUANTITY, MAX_QUANTITY) - inCart;
  const needsVariant = variants.length > 0 && !variant;
  const current = Math.max(1, Math.min(quantity, available));

  if (isSoldOut(product)) {
    return <p className="font-semibold">Utsolgt akkurat nå.</p>;
  }

  const add = () => {
    addToCart({ productId: product.id, variantId, quantity: current });
    setQuantity(1);
    setAdded(true);
  };

  return (
    <div className="grid gap-6">
      {variants.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-sm font-semibold">Velg variant</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((option) => {
              const soldOut = option.stock === 0;
              return (
                <label
                  key={option.id}
                  className={cn(
                    "relative grid h-11 min-w-12 place-items-center border-2 border-border px-4 text-sm font-semibold transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring",
                    soldOut
                      ? "cursor-not-allowed bg-muted text-muted-foreground line-through opacity-60"
                      : "cursor-pointer bg-card hover:bg-primary/30 has-checked:bg-primary",
                  )}
                >
                  <input
                    type="radio"
                    name="variant"
                    value={option.id}
                    checked={option.id === variantId}
                    disabled={soldOut}
                    onChange={() => {
                      setVariantId(option.id);
                      setAdded(false);
                    }}
                    className="sr-only"
                  />
                  {option.name}
                  {soldOut && <span className="sr-only"> (utsolgt)</span>}
                </label>
              );
            })}
          </div>
          {variant && variant.stock !== null && variant.stock <= LOW_STOCK && (
            <p className="mt-3 text-sm text-muted-foreground">Bare {variant.stock} igjen på lager.</p>
          )}
        </fieldset>
      )}

      <div className="flex flex-wrap items-stretch gap-3">
        <QuantityStepper value={current} max={Math.max(1, available)} label="Antall" onChange={setQuantity} />
        <Button
          onClick={add}
          disabled={needsVariant || available < 1}
          className="h-11 flex-1 border-2 border-border px-6 text-base font-semibold hover:bg-primary/80"
        >
          {needsVariant ? "Velg variant først" : "Legg i handlekurven"}
        </Button>
      </div>

      <div aria-live="polite" className="text-sm">
        {added ? (
          <p className="flex flex-wrap items-center justify-between gap-3 border-2 border-border bg-muted px-4 py-3">
            Lagt i handlekurven.
            <Link
              href="/butikk/handlekurv"
              className="font-semibold underline decoration-primary decoration-4 underline-offset-4 hover:decoration-foreground"
            >
              Gå til handlekurven
            </Link>
          </p>
        ) : (
          !needsVariant &&
          available < 1 && <p className="text-muted-foreground">Du har allerede så mange du kan kjøpe i handlekurven.</p>
        )}
      </div>
    </div>
  );
}
