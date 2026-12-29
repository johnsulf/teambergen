import Link from "next/link";
import { notFound } from "next/navigation";
import { requireShopPage, shopMetadata } from "@/lib/shop/access";
import { getActiveProduct } from "@/lib/shop/data";
import { formatPrice } from "@/lib/shop/utils";
import { EditButton } from "@/components/cms/edit-button";
import { EditorOnly } from "@/components/cms/editor-provider";
import { Markdown } from "@/components/markdown";
import { Section } from "@/components/section";
import { ProductImage } from "@/components/shop/product-image";
import { ProductPurchase } from "@/components/shop/product-purchase";

type Props = { params: Promise<{ slug: string }> };

export function generateMetadata({ params }: Props) {
  return shopMetadata(async () => {
    const { slug } = await params;
    const product = await getActiveProduct(slug);
    if (!product) return { title: "Fant ikke produktet" };
    return {
      title: product.name,
      description: `${product.name} fra Team Bergen?. ${formatPrice(product.price_ore)}.`,
      alternates: { canonical: `/butikk/${product.slug}` },
      ...(product.image_url ? { openGraph: { images: [{ url: product.image_url }] } } : {}),
    };
  });
}

export default async function ProductPage({ params }: Props) {
  await requireShopPage();
  const { slug } = await params;
  const product = await getActiveProduct(slug);
  if (!product) notFound();

  return (
    <Section className="py-10 md:py-16">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <Link href="/butikk" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          &larr; Alle varer
        </Link>
        <EditorOnly always>
          <EditButton href={`/admin/butikk/produkter/${product.id}`}>Rediger produkt</EditButton>
        </EditorOnly>
      </div>

      <div className="grid items-start gap-10 md:grid-cols-2 lg:gap-16">
        <div className="relative aspect-square overflow-hidden border-2 border-border bg-secondary shadow-md">
          <ProductImage
            src={product.image_url}
            alt={product.name}
            priority
            sizes="(min-width: 768px) 30rem, 100vw"
          />
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{product.name}</h1>
          <p className="mt-3 font-heading text-2xl font-bold tabular-nums">{formatPrice(product.price_ore)}</p>
          {product.description && (
            <Markdown className="mt-6 leading-relaxed text-muted-foreground">{product.description}</Markdown>
          )}
          <div className="mt-8 border-t-2 border-border pt-8">
            <ProductPurchase product={product} />
          </div>
        </div>
      </div>
    </Section>
  );
}
