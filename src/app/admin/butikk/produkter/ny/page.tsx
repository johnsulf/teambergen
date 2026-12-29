import { requireEditorPage } from "@/lib/auth";
import { ProductForm } from "@/components/admin/product-form";

export const metadata = { title: "Nytt produkt" };

export default async function NewProductPage() {
  await requireEditorPage("/admin/butikk/produkter/ny");
  return <ProductForm />;
}
