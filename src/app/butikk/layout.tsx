import Link from "next/link";
import { requireShopPage } from "@/lib/shop/access";
import { isShopPublic } from "@/lib/shop/config";
import { CartLink } from "@/components/shop/cart-link";

// Tilgang, pris og lager sjekkes ved hver forespørsel.
export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  await requireShopPage();

  return (
    <>
      <div className="border-b-2 border-border bg-background">
        <div className="mx-auto flex h-12 max-w-5xl items-center gap-4 px-4 sm:px-6">
          <Link
            href="/butikk"
            className="font-heading text-sm font-bold decoration-primary decoration-4 underline-offset-4 hover:underline"
          >
            Butikk
          </Link>
          {!isShopPublic() && (
            <span className="truncate border-2 border-border bg-primary px-2 py-0.5 font-heading text-[0.65rem] font-semibold uppercase tracking-[0.12em]">
              Skjult · testmodus
            </span>
          )}
          <CartLink className="ml-auto" />
        </div>
      </div>
      {children}
    </>
  );
}
