import type Stripe from "stripe";
import { getStripe } from "@/lib/shop/stripe";
import type { ShippingAddress } from "@/lib/shop/types";
import { UUID_PATTERN } from "@/lib/shop/utils";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Kalles av Stripe og er derfor åpen også når butikken er skjult. Signaturen
 * beviser at forespørselen kommer fra Stripe.
 *
 * Feil gir 500, slik at Stripe prøver igjen. Håndteringen tåler gjentakelser.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[stripe] STRIPE_WEBHOOK_SECRET mangler.");
    return new Response("Webhooken er ikke satt opp.", { status: 500 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Mangler signatur.", { status: 400 });

  // Signaturen gjelder den rå teksten, så den må leses før JSON-tolking.
  const body = await request.text();

  let stripe: Stripe;
  try {
    stripe = getStripe();
  } catch (error) {
    console.error("[stripe]", error);
    return new Response("Stripe er ikke satt opp.", { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, secret);
  } catch {
    return new Response("Ugyldig signatur.", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCompleted(stripe, event.data.object);
        break;
      case "checkout.session.expired":
        await handleExpired(event.data.object);
        break;
    }
  } catch (error) {
    console.error(`[stripe] Klarte ikke å behandle ${event.type} (${event.id}):`, error);
    return new Response("Behandlingen feilet.", { status: 500 });
  }

  return Response.json({ received: true });
}

/** Sesjoner uten ordre-id kommer ikke fra butikken og ignoreres. */
function getOrderId(session: Stripe.Checkout.Session): string | null {
  const id = session.metadata?.order_id;
  return id && UUID_PATTERN.test(id) ? id : null;
}

async function handleCompleted(stripe: Stripe, eventSession: Stripe.Checkout.Session) {
  const orderId = getOrderId(eventSession);
  if (!orderId) return;

  // Formatet på hendelsen følger API-versjonen i Stripe-kontoen. Ved å hente
  // sesjonen får vi alltid formatet stripe-pakken er laget for.
  const session = await stripe.checkout.sessions.retrieve(eventSession.id);
  if (session.payment_status === "unpaid") return;

  const shipping = session.collected_information?.shipping_details ?? null;
  const customer = session.customer_details;
  const address: ShippingAddress | null = shipping
    ? {
        line1: shipping.address.line1,
        line2: shipping.address.line2,
        postal_code: shipping.address.postal_code,
        city: shipping.address.city,
        country: shipping.address.country,
      }
    : null;
  const paymentIntent = session.payment_intent;

  // Status, kundeinfo og lager oppdateres i én transaksjon i databasen.
  const { data: result, error } = await createAdminClient().rpc("mark_order_paid", {
    p_order_id: orderId,
    p_session_id: session.id,
    p_payment_intent_id:
      typeof paymentIntent === "string" ? paymentIntent : (paymentIntent?.id ?? null),
    p_customer_name:
      shipping?.name ??
      session.collected_information?.individual_name ??
      customer?.name ??
      null,
    p_customer_email: customer?.email ?? null,
    p_customer_phone: customer?.phone ?? null,
    p_shipping_address: address,
    p_total_ore: session.amount_total ?? 0,
  });
  if (error) throw new Error(error.message);
  if (result === "not_found") {
    throw new Error(`Fant ingen ordre ${orderId} for den betalte sesjonen ${session.id}.`);
  }
}

async function handleExpired(session: Stripe.Checkout.Session) {
  const orderId = getOrderId(session);
  if (!orderId) return;
  // Bare ventende ordrer avbrytes, så en betalt ordre kan aldri bli overskrevet.
  const { error } = await createAdminClient()
    .from("orders")
    .update({ status: "cancelled" })
    .eq("id", orderId)
    .eq("status", "pending");
  if (error) throw new Error(error.message);
}
