import type { Product, ProductVariant } from "./types";

const wholeKroner = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 });
const withOre = new Intl.NumberFormat("nb-NO", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 29900 → «299 kr», 29950 → «299,50 kr». */
export function formatPrice(ore: number): string {
  const formatter = ore % 100 === 0 ? wholeKroner : withOre;
  return `${formatter.format(ore / 100)} kr`;
}

/** «299» eller «299,50» → øre. Returnerer null hvis teksten ikke er en pris. */
export function parsePrice(input: string): number | null {
  const match = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(input.replace(/\s/g, ""));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

export function activeVariants(product: Product): ProductVariant[] {
  return product.variants.filter((variant) => variant.active);
}

/** Et produkt uten varianter har ikke lagerstyring og kan alltid kjøpes. */
export function isSoldOut(product: Product): boolean {
  return (
    product.variants.length > 0 &&
    activeVariants(product).every((variant) => variant.stock === 0)
  );
}

/** Kort ordrenummer som er lett å lese opp. */
export function orderNumber(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

export const UUID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
