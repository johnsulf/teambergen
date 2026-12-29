import Link from "next/link";
import type { Product } from "@/lib/shop/types";
import { activeVariants, formatPrice, isSoldOut } from "@/lib/shop/utils";
import { ProductImage } from "./product-image";

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const variants = activeVariants(product);
  const soldOut = isSoldOut(product);

  return (
    <Link
      href={`/butikk/${product.slug}`}
      className="group flex w-full flex-col border-2 border-border bg-card shadow-sm transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="relative aspect-square overflow-hidden border-b-2 border-border bg-secondary">
        <ProductImage
          src={product.image_url}
          priority={priority}
          sizes="(min-width: 1024px) 20rem, (min-width: 640px) 50vw, 100vw"
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {soldOut && (
          <span className="absolute top-3 left-3 border-2 border-border bg-background px-2 py-0.5 text-sm font-semibold">
            Utsolgt
          </span>
        )}
      </div>
      <div className="flex flex-1 items-start justify-between gap-4 p-5">
        <div className="min-w-0">
          <h2 className="text-lg leading-snug font-bold tracking-tight decoration-primary decoration-4 underline-offset-4 group-hover:underline">
            {product.name}
          </h2>
          {variants.length > 1 && (
            <p className="mt-1 text-sm text-muted-foreground">{variants.map((v) => v.name).join(", ")}</p>
          )}
        </div>
        <p className="shrink-0 font-heading text-lg leading-snug font-bold tabular-nums">
          {formatPrice(product.price_ore)}
        </p>
      </div>
    </Link>
  );
}
