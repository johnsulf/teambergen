import { requireShopPage, shopMetadata } from "@/lib/shop/access";
import { getActiveProducts } from "@/lib/shop/data";
import { Section } from "@/components/section";
import { CartView } from "@/components/shop/cart-view";

export function generateMetadata() {
  return shopMetadata(() => ({ title: "Handlekurv", robots: { index: false, follow: false } }));
}

export default async function CartPage() {
  await requireShopPage();
  const products = await getActiveProducts();

  return (
    <Section className="py-10 md:py-16">
      <h1 className="mb-8 text-3xl font-bold tracking-tight md:text-4xl">Handlekurv</h1>
      <CartView products={products} />
    </Section>
  );
}
