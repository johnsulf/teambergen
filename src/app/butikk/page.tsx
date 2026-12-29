import { requireShopPage, shopMetadata } from "@/lib/shop/access";
import { getActiveProducts } from "@/lib/shop/data";
import { EditableText } from "@/components/cms/editable-text";
import { EditButton } from "@/components/cms/edit-button";
import { EditorOnly } from "@/components/cms/editor-provider";
import { PageHeader, pageHeaderLeadClass } from "@/components/page-header";
import { Section } from "@/components/section";
import { ProductCard } from "@/components/shop/product-card";

export function generateMetadata() {
  return shopMetadata(() => ({
    title: "Butikk",
    description: "Klær og utstyr fra Team Bergen?. Hent i Bergen eller få det sendt.",
    alternates: { canonical: "/butikk" },
  }));
}

export default async function ShopPage() {
  await requireShopPage();
  const products = await getActiveProducts();

  return (
    <>
      <PageHeader
        title="Butikk"
        lead={
          <EditableText
            id="butikk.lead"
            label="Butikk: ingress"
            fallback="Klær og utstyr fra Team Bergen?. Hent i Bergen, eller få det sendt hjem."
            className={pageHeaderLeadClass}
          />
        }
      >
        <EditorOnly always>
          <div className="mt-8">
            <EditButton href="/admin/butikk/produkter">Rediger produkter</EditButton>
          </div>
        </EditorOnly>
      </PageHeader>

      <Section>
        {products.length > 0 ? (
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product, index) => (
              <li key={product.id} className="flex">
                <ProductCard product={product} priority={index < 3} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="border-2 border-dashed border-border px-6 py-16 text-center">
            <p className="font-heading text-xl font-bold">Ingen varer akkurat nå</p>
            <p className="mt-2 text-muted-foreground">Vi fyller på snart. Kom gjerne tilbake.</p>
          </div>
        )}
      </Section>
    </>
  );
}
