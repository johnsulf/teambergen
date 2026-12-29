import Link from "next/link";
import { requireEditorPage } from "@/lib/auth";
import { formatDateTime } from "@/lib/cms/utils";
import { deliveryLabels } from "@/data/shop";
import { ORDER_ITEM_COLUMNS } from "@/lib/shop/data";
import type { Order, OrderStatus } from "@/lib/shop/types";
import { formatPrice, orderNumber } from "@/lib/shop/utils";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { FulfillButton } from "@/components/admin/fulfill-button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Ordrer" };

const PAGE_LIMIT = 200;

const statuses: Record<OrderStatus, { label: string; className: string }> = {
  paid: { label: "Betalt", className: "bg-primary" },
  fulfilled: { label: "Levert", className: "bg-secondary text-secondary-foreground" },
  pending: { label: "Venter", className: "bg-background text-muted-foreground" },
  cancelled: { label: "Avbrutt", className: "bg-muted text-muted-foreground" },
};

const filters: { value: OrderStatus | null; label: string }[] = [
  { value: null, label: "Alle" },
  { value: "paid", label: "Skal leveres" },
  { value: "fulfilled", label: "Levert" },
  { value: "pending", label: "Venter på betaling" },
  { value: "cancelled", label: "Avbrutt" },
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const { supabase } = await requireEditorPage("/admin/butikk/ordrer");
  const filter = filters.find((f) => f.value !== null && f.value === status)?.value ?? null;

  let query = supabase
    .from("orders")
    .select(
      `id, status, customer_name, customer_email, customer_phone, delivery_method, shipping_address, shipping_ore, total_ore, oversold, created_at, paid_at, ${ORDER_ITEM_COLUMNS}`,
    )
    .order("created_at", { ascending: false })
    .limit(PAGE_LIMIT);
  if (filter) query = query.eq("status", filter);
  const { data, error } = await query;
  const orders = (data ?? []) as unknown as Order[];

  return (
    <>
      <AdminPageHeader
        title="Ordrer"
        description="Betalte ordrer skal leveres eller hentes. Marker dem når kunden har fått varene."
      />

      <nav aria-label="Filtrer ordrer" className="mb-6 flex flex-wrap gap-2">
        {filters.map((item) => (
          <Link
            key={item.label}
            href={item.value ? `/admin/butikk/ordrer?status=${item.value}` : "/admin/butikk/ordrer"}
            aria-current={item.value === filter ? "page" : undefined}
            className={cn(
              "border-2 border-border px-3 py-1.5 text-sm font-semibold transition-colors",
              item.value === filter ? "bg-secondary text-secondary-foreground" : "bg-background hover:bg-primary/30",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {error ? (
        <p className="border-2 border-destructive bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Klarte ikke å hente ordrer: {error.message}
        </p>
      ) : orders.length === 0 ? (
        <div className="border-2 border-dashed border-border bg-background px-6 py-16 text-center">
          <p className="font-heading text-xl font-bold">Ingen ordrer her</p>
          <p className="mt-2 text-muted-foreground">Nye ordrer dukker opp når noen går til betaling.</p>
        </div>
      ) : (
        <ul className="grid gap-6">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </ul>
      )}

      {orders.length === PAGE_LIMIT && (
        <p className="mt-6 text-sm text-muted-foreground">Viser de {PAGE_LIMIT} siste ordrene.</p>
      )}
    </>
  );
}

function OrderCard({ order }: { order: Order }) {
  const status = statuses[order.status];
  const address = order.shipping_address;
  const canChange = order.status === "paid" || order.status === "fulfilled";

  return (
    <li className="border-2 border-border bg-background shadow-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-border px-5 py-3">
        <span
          className={cn(
            "inline-flex w-24 justify-center border-2 border-border px-2 py-0.5 font-heading text-[0.65rem] font-semibold uppercase tracking-[0.16em]",
            status.className,
          )}
        >
          {status.label}
        </span>
        <h2 className="font-bold tabular-nums">{orderNumber(order.id)}</h2>
        <p className="text-sm text-muted-foreground">
          {order.paid_at
            ? `Betalt ${formatDateTime(order.paid_at)}`
            : `Opprettet ${formatDateTime(order.created_at)}`}
        </p>
        <p className="ml-auto font-heading text-lg font-bold tabular-nums">{formatPrice(order.total_ore)}</p>
      </div>

      {order.oversold && (
        <p className="border-b-2 border-border bg-destructive/10 px-5 py-3 text-sm">
          <strong>Solgt mer enn lageret.</strong> Minst én vare ble utsolgt før betalingen gikk
          gjennom. Avtal levering eller refusjon med kunden.
        </p>
      )}

      <div className="grid gap-6 px-5 py-5 md:grid-cols-[minmax(0,1fr)_16rem]">
        <ul className="grid content-start gap-2 text-sm">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <span>
                <span className="font-semibold tabular-nums">{item.quantity} ×</span> {item.product_name}
                {item.variant_name && <span className="text-muted-foreground"> ({item.variant_name})</span>}
              </span>
              <span className="tabular-nums">{formatPrice(item.unit_price_ore * item.quantity)}</span>
            </li>
          ))}
          {order.shipping_ore > 0 && (
            <li className="flex justify-between gap-4 text-muted-foreground">
              <span>Frakt</span>
              <span className="tabular-nums">{formatPrice(order.shipping_ore)}</span>
            </li>
          )}
        </ul>

        <div className="grid content-start gap-3 text-sm">
          <div className="break-words">
            <p className="font-semibold">{order.customer_name ?? "Ukjent kunde"}</p>
            {order.customer_email && (
              <p>
                <a href={`mailto:${order.customer_email}`} className="underline underline-offset-4">
                  {order.customer_email}
                </a>
              </p>
            )}
            {order.customer_phone && (
              <p>
                <a href={`tel:${order.customer_phone}`} className="underline underline-offset-4">
                  {order.customer_phone}
                </a>
              </p>
            )}
          </div>
          <div>
            <p className="font-semibold">{deliveryLabels[order.delivery_method]}</p>
            {address && (
              <address className="not-italic text-muted-foreground">
                {address.line1}
                {address.line2 && (
                  <>
                    <br />
                    {address.line2}
                  </>
                )}
                <br />
                {address.postal_code} {address.city}
              </address>
            )}
          </div>
          {canChange && (
            <FulfillButton
              orderId={order.id}
              fulfilled={order.status === "fulfilled"}
              label={order.delivery_method === "pickup" ? "Marker som hentet" : "Marker som levert"}
            />
          )}
        </div>
      </div>
    </li>
  );
}
