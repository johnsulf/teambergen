import "server-only";

import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEditor } from "@/lib/auth";
import { isShopPublic } from "./config";

/** Butikken er åpen for alle når SHOP_PUBLIC er «true», ellers bare for redaktører. */
const canAccessShop = cache(async (): Promise<boolean> => {
  return isShopPublic() || (await getEditor()) !== null;
});

/** For butikksider: gir 404 uten tilgang, slik at butikken ikke røpes. */
export async function requireShopPage(): Promise<void> {
  if (!(await canAccessShop())) notFound();
}

/** For server actions: kaster uten tilgang. */
export async function requireShopAccess(): Promise<void> {
  if (!(await canAccessShop())) throw new Error("Butikken er ikke åpen.");
}

/** Metadata som ikke røper butikken for besøkende uten tilgang. */
export async function shopMetadata(
  load: () => Metadata | Promise<Metadata>,
): Promise<Metadata> {
  if (!(await canAccessShop())) return { title: "Siden finnes ikke" };
  const metadata = await load();
  return isShopPublic()
    ? metadata
    : { ...metadata, robots: { index: false, follow: false } };
}
