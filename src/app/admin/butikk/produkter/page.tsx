import Link from "next/link";
import { requireEditorPage } from "@/lib/auth";
import { isShopPublic } from "@/lib/shop/config";
import { mapProduct, PRODUCT_COLUMNS } from "@/lib/shop/data";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ProductList } from "@/components/admin/product-list";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Produkter" };

export default async function AdminProductsPage() {
  const { supabase } = await requireEditorPage("/admin/butikk/produkter");
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .order("sort_order")
    .order("name");

  return (
    <>
      <AdminPageHeader
        title="Produkter"
        description={
          isShopPublic()
            ? "Aktive produkter vises på /butikk i denne rekkefølgen."
            : "Butikken er skjult. Bare innloggede redaktører kan åpne /butikk."
        }
        actions={
          <>
            <Button variant="outline" render={<Link href="/butikk" />}>
              Se butikken
            </Button>
            <Button render={<Link href="/admin/butikk/produkter/ny" />}>Nytt produkt</Button>
          </>
        }
      />
      {error ? (
        <p className="border-2 border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Klarte ikke å hente produkter: {error.message}
        </p>
      ) : (
        <ProductList products={(data ?? []).map(mapProduct)} />
      )}
    </>
  );
}
