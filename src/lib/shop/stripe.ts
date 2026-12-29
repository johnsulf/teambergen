import "server-only";

import Stripe from "stripe";
import { isShopPublic } from "./config";

let client: Stripe | undefined;

export function getStripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY mangler.");
  // Så lenge butikken er skjult, skal det ikke være mulig å ta imot ekte penger.
  if (!isShopPublic() && !/^(sk|rk)_test_/.test(key)) {
    throw new Error("Butikken er skjult og krever en testnøkkel (sk_test_…).");
  }
  client = new Stripe(key);
  return client;
}
