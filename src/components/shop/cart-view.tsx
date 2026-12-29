"use client";

import * as React from "react";
import Link from "next/link";
import { startCheckout } from "@/app/actions/checkout";
import { MAX_QUANTITY, SHIPPING_ORE, deliveryLabels } from "@/data/shop";
import { removeFromCart, setQuantity, useCart } from "@/lib/shop/cart";
import type { CartLine, DeliveryMethod, Product, ProductVariant } from "@/lib/shop/types";
import { formatPrice } from "@/lib/shop/utils";
import { Button } from "@/components/ui/button";
import { ProductImage } from "./product-image";
import { QuantityStepper } from "./quantity-stepper";

interface Row {
  line: CartLine;
  product?: Product;
  variant?: ProductVariant;
  /** Hvorfor linjen ikke kan kjøpes slik den er. */
  problem: string | null;
}

function toRow(line: CartLine, products: Product[]): Row {
  const product = products.find((p) => p.id === line.productId);
  const variant = product?.variants.find((v) => v.id === line.variantId && v.active);
  const variantMissing = product && (product.variants.length > 0 ? !variant : line.variantId !== null);

  let problem: string | null = null;
  if (!product || variantMissing) problem = "Ikke lenger til salgs";
  else if (variant?.stock === 0) problem = "Utsolgt";
  else if (variant && variant.stock !== null && variant.stock < line.quantity) {
    problem = `Bare ${variant.stock} igjen på lager`;
  }
  return { line, product, variant, problem };
}

const deliveryOptions: { value: DeliveryMethod; description: string; price: string }[] = [
  { value: "pickup", description: "Vi avtaler tid og sted på e-post.", price: "Gratis" },
  { value: "shipping", description: "Vi sender til adresser i Norge.", price: formatPrice(SHIPPING_ORE) },
];

export function CartView({ products }: { products: Product[] }) {
  const cart = useCart();
  const [delivery, setDelivery] = React.useState<DeliveryMethod>("pickup");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  if (cart === null) {
    return <div className="min-h-64" aria-busy />;
  }

  if (cart.length === 0) {
    return (
      <div className="border-2 border-dashed border-border px-6 py-16 text-center">
        <p className="font-heading text-xl font-bold">Handlekurven er tom</p>
        <Button className="mt-6" render={<Link href="/butikk" />}>
          Se varene
        </Button>
      </div>
    );
  }

  const rows = cart.map((line) => toRow(line, products));
  const itemsOre = rows.reduce(
    (sum, { line, product }) => sum + (product ? product.price_ore * line.quantity : 0),
    0,
  );
  const shippingOre = delivery === "shipping" ? SHIPPING_ORE : 0;
  const hasProblem = rows.some((row) => row.problem);

  const checkout = () => {
    setError(null);
    startTransition(async () => {
      const result = await startCheckout(cart, delivery);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      window.location.assign(result.data.url);
    });
  };

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
      <ul className="divide-y-2 divide-border border-y-2 border-border">
        {rows.map(({ line, product, variant, problem }) => (
          <li key={`${line.productId}:${line.variantId}`} className="flex gap-4 py-5 sm:gap-6">
            <div className="relative size-20 shrink-0 overflow-hidden border-2 border-border bg-secondary sm:size-24">
              <ProductImage src={product?.image_url ?? null} sizes="6rem" />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  {product ? (
                    <Link
                      href={`/butikk/${product.slug}`}
                      className="font-bold decoration-primary decoration-4 underline-offset-4 hover:underline"
                    >
                      {product.name}
                    </Link>
                  ) : (
                    <p className="font-bold">Ukjent vare</p>
                  )}
                  {variant && <p className="text-sm text-muted-foreground">{variant.name}</p>}
                  {problem && <p className="mt-1 text-sm font-semibold text-destructive">{problem}</p>}
                </div>
                {product && (
                  <p className="shrink-0 font-semibold tabular-nums">
                    {formatPrice(product.price_ore * line.quantity)}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {product && (
                  <QuantityStepper
                    value={line.quantity}
                    max={Math.min(variant?.stock ?? MAX_QUANTITY, MAX_QUANTITY)}
                    label={`Antall ${product.name}`}
                    onChange={(quantity) => setQuantity(line, quantity)}
                  />
                )}
                <button
                  type="button"
                  onClick={() => removeFromCart(line)}
                  className="text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  Fjern
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <section aria-label="Levering og betaling" className="border-2 border-border bg-card p-5 shadow-sm">
        <fieldset className="grid gap-2">
          <legend className="mb-3 font-heading font-bold">Levering</legend>
          {deliveryOptions.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-start gap-3 border-2 border-border p-3 text-sm transition-colors hover:bg-primary/20 has-checked:bg-primary/40 has-focus-visible:ring-3 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="delivery"
                value={option.value}
                checked={delivery === option.value}
                onChange={() => setDelivery(option.value)}
                className="mt-0.5 size-4 accent-foreground"
              />
              <span className="flex-1">
                <span className="font-semibold">{deliveryLabels[option.value]}</span>
                <span className="block text-muted-foreground">{option.description}</span>
              </span>
              <span className="font-semibold tabular-nums">{option.price}</span>
            </label>
          ))}
        </fieldset>

        <dl className="mt-6 grid gap-2 text-sm">
          <div className="flex justify-between">
            <dt>Varer</dt>
            <dd className="tabular-nums">{formatPrice(itemsOre)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Frakt</dt>
            <dd className="tabular-nums">{shippingOre ? formatPrice(shippingOre) : "Gratis"}</dd>
          </div>
          <div className="mt-2 flex items-baseline justify-between border-t-2 border-border pt-4">
            <dt className="font-heading font-bold">Totalt</dt>
            <dd className="font-heading text-2xl font-bold tabular-nums">{formatPrice(itemsOre + shippingOre)}</dd>
          </div>
        </dl>

        <Button
          onClick={checkout}
          disabled={pending || hasProblem}
          className="mt-6 h-12 w-full border-2 border-border text-base font-semibold hover:bg-primary/80"
        >
          {pending ? "Åpner betaling…" : "Til betaling"}
        </Button>
        {hasProblem && (
          <p className="mt-3 text-sm text-muted-foreground">
            Fjern varene som ikke kan kjøpes, eller juster antallet.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 border-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Du betaler trygt hos Stripe. Les{" "}
          <Link href="/butikk/vilkar" className="underline underline-offset-2">
            salgsvilkårene
          </Link>{" "}
          og{" "}
          <Link href="/butikk/personvern" className="underline underline-offset-2">
            hvordan vi behandler opplysningene dine
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
