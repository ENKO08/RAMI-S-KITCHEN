export type Category = "dishes" | "juices" | "fruits";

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
