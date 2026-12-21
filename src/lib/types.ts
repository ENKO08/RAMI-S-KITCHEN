/** packages: weekly / monthly plans and mixed packs (free delivery when free_delivery is set). */
export type Category = "dishes" | "juices" | "fruits" | "packages";

export interface MenuItem {
  id: string;
  name: string;
  category: Category;
  description: string;
  price: number;
  unit: string;
  stock: number;
  image_url: string;
  is_active: boolean;
  /** Orders containing this item get free delivery (used for weekly / monthly plans). */
  free_delivery?: boolean;
  created_at?: string;
}

export type PaymentMethod = "online" | "on_delivery";
export type PaymentStatus = "paid" | "pending";
/** awaiting_payment: online order saved, Paystack not confirmed yet. cancelled: never paid, stock returned. */
export type OrderStatus = "awaiting_payment" | "new" | "preparing" | "out_for_delivery" | "completed" | "cancelled";

export interface OrderLine {
  item_id: string;
  name: string;
  price: number;
  qty: number;
}

export interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  zone_id: string;
  zone_label: string;
  delivery_fee: number;
  landmark: string;
  items: OrderLine[];
  subtotal: number;
  total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  status: OrderStatus;
  /** Coupon discount taken off the subtotal (0 when no coupon). */
  discount?: number;
  coupon_code?: string | null;
  /** Customer note, e.g. preferred delivery days for a weekly plan. */
  notes?: string;
  created_at: string;
}

export interface Coupon {
  code: string;
  kind: "percent" | "amount";
  /** Percent off (1–100) or cedis off. */
  value: number;
  min_subtotal: number;
  active: boolean;
  /** ISO date-time, or null for no expiry. */
  expires_at: string | null;
  /** null = unlimited */
  max_uses: number | null;
  uses: number;
  created_at?: string;
}

/** What a customer sees when tracking an order (no other customers' details). */
export interface TrackedOrder {
  id: string;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  items: OrderLine[];
  zone_label: string;
  delivery_fee: number;
  discount: number;
  total: number;
  created_at: string;
}

export interface Review {
  id: string;
  customer_name: string;
  area: string;
  rating: number;
  comment: string;
  order_id: string | null;
  verified: boolean;
  created_at: string;
}

export interface SmsLogEntry {
  id: string;
  to: string;
  message: string;
  kind: "new_order" | "out_for_delivery" | "test";
  status: "sent" | "simulated" | "failed";
  detail?: string;
  created_at: string;
}

export interface DeliveryZone {
  id: string;
  label: string;
  fee: number;
}

/** Returned by POST /api/orders for online orders: what the checkout needs to open Paystack. */
export interface PaymentRequest {
  order_id: string;
  amount: number;
  currency: "GHS";
  email: string;
}
