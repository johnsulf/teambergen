export interface ProductVariant {
  id: string;
  name: string;
  /** null = ubegrenset */
  stock: number | null;
  active: boolean;
  sort_order: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_ore: number;
  image_url: string | null;
  active: boolean;
  sort_order: number;
  /** Alle varianter, også deaktiverte. Se activeVariants(). */
  variants: ProductVariant[];
}

export interface CartLine {
  productId: string;
  variantId: string | null;
  quantity: number;
}

export type DeliveryMethod = "pickup" | "shipping";

export type OrderStatus = "pending" | "paid" | "fulfilled" | "cancelled";

export interface ShippingAddress {
  line1: string | null;
  line2: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
}

export interface OrderItem {
  id: string;
  product_name: string;
  variant_name: string | null;
  unit_price_ore: number;
  quantity: number;
}

export interface Order {
  id: string;
  status: OrderStatus;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  delivery_method: DeliveryMethod;
  shipping_address: ShippingAddress | null;
  shipping_ore: number;
  total_ore: number;
  oversold: boolean;
  created_at: string;
  paid_at: string | null;
  items: OrderItem[];
}

/** Det kunden får se på takkesiden, uten personopplysninger. */
export type OrderReceipt = Pick<
  Order,
  "id" | "status" | "delivery_method" | "shipping_ore" | "total_ore" | "items"
>;
