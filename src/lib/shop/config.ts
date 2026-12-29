/** Leses på serveren. Send verdien videre som prop til klientkomponenter. */
export function isShopPublic(): boolean {
  return process.env.SHOP_PUBLIC === "true";
}
