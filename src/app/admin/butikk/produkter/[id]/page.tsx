import { notFound } from "next/navigation";
import { requireEditorPage } from "@/lib/auth";
import { mapProduct, PRODUCT_COLUMNS } from "@/lib/shop/data";
import { UUID_PATTERN } from "@/lib/shop/utils";
import { ProductForm } from "@/components/admin/product-form";

export const metadata = { title: "Rediger produkt" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireEditorPage(`/admin/butikk/produkter/${id}`);
  if (!UUID_PATTERN.test(id)) notFound();

  const { data } = await supabase
    .from("products")
    .select(PRODUCT_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  return <ProductForm product={mapProduct(data)} />;
}
