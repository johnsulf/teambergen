import Link from "next/link";
import { notFound } from "next/navigation";
import { siteConfig } from "@/data/site";
import { deliveryLabels } from "@/data/shop";
import { requireShopPage, shopMetadata } from "@/lib/shop/access";
import { getOrderReceipt } from "@/lib/shop/data";
import type { OrderReceipt } from "@/lib/shop/types";
import { formatPrice, orderNumber } from "@/lib/shop/utils";
import { Section } from "@/components/section";
import { ClearCart, OrderStatusPoller } from "@/components/shop/order-status";
import { Button } from "@/components/ui/button";

export function generateMetadata() {
  return shopMetadata(() => ({ title: "Ordrestatus", robots: { index: false, follow: false } }));
}

function statusText(order: OrderReceipt): { title: string; text: string } {
  switch (order.status) {
    case "paid":
      return {
        title: "Takk for handelen!",
        text:
          order.delivery_method === "pickup"
            ? "Betalingen er mottatt. Vi sender deg en e-post for å avtale henting i Bergen."
            : "Betalingen er mottatt. Vi pakker varene og sender dem til adressen du oppga.",
      };
    case "fulfilled":
      return { title: "Ordren er levert", text: "Takk for at du støtter Team Bergen?." };
    case "cancelled":
      return {
        title: "Ordren ble avbrutt",
        text: "Betalingen ble ikke fullført. Du kan prøve igjen fra handlekurven.",
      };
    case "pending":
      return {
        title: "Vi venter på betalingen",
        text: "Det tar vanligvis noen sekunder før betalingen er bekreftet. Siden oppdaterer seg selv.",
      };
  }
}

/** Viser bare statusen. Det er webhooken som markerer ordren som betalt. */
export default async function ThankYouPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  await requireShopPage();
  const { session_id: sessionId } = await searchParams;
  const order = typeof sessionId === "string" ? await getOrderReceipt(sessionId) : null;
  if (!order) notFound();

  const { title, text } = statusText(order);
  const isPaid = order.status === "paid" || order.status === "fulfilled";

  return (
    <Section className="py-10 md:py-16">
      {isPaid && <ClearCart orderId={order.id} />}
      {order.status === "pending" && <OrderStatusPoller />}

      <div className="mx-auto max-w-xl">
        <div aria-live="polite">
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
          <p className="mt-4 text-lg text-muted-foreground">{text}</p>
        </div>

        <section aria-label="Ordren" className="mt-10 border-2 border-border bg-card shadow-sm">
          <div className="flex flex-wrap justify-between gap-2 border-b-2 border-border px-5 py-3 text-sm">
            <h2 className="font-bold">Ordre {orderNumber(order.id)}</h2>
            <p className="text-muted-foreground">{deliveryLabels[order.delivery_method]}</p>
          </div>
          <ul className="grid gap-2 px-5 py-4 text-sm">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4">
                <span>
                  {item.quantity} × {item.product_name}
                  {item.variant_name && ` (${item.variant_name})`}
                </span>
                <span className="tabular-nums">{formatPrice(item.unit_price_ore * item.quantity)}</span>
              </li>
            ))}
            {order.shipping_ore > 0 && (
              <li className="flex justify-between gap-4">
                <span>Frakt</span>
                <span className="tabular-nums">{formatPrice(order.shipping_ore)}</span>
              </li>
            )}
          </ul>
          <p className="flex items-baseline justify-between border-t-2 border-border px-5 py-4 font-heading font-bold">
            Totalt <span className="text-xl tabular-nums">{formatPrice(order.total_ore)}</span>
          </p>
        </section>

        <p className="mt-8 text-sm text-muted-foreground">
          Spørsmål? Skriv til{" "}
          <a href={`mailto:${siteConfig.email}`} className="font-medium text-foreground underline underline-offset-4">
            {siteConfig.email}
          </a>{" "}
          og oppgi ordrenummeret.
        </p>
        <Button
          className="mt-6"
          variant="outline"
          render={<Link href={order.status === "cancelled" ? "/butikk/handlekurv" : "/butikk"} />}
        >
          {order.status === "cancelled" ? "Til handlekurven" : "Tilbake til butikken"}
        </Button>
      </div>
    </Section>
  );
}
