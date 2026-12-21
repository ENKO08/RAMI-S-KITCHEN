import type { Metadata } from "next";
import SubpageShell from "@/components/SubpageShell";
import TrackOrders from "@/components/TrackOrders";
import { RamisProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Track my order | Rami's, Tamale",
  description: "See where your Rami's order is: received, preparing, out for delivery or delivered.",
  alternates: { canonical: "/orders" },
};

export default function OrdersPage() {
  return (
    <RamisProvider>
      <SubpageShell>
        <TrackOrders />
      </SubpageShell>
    </RamisProvider>
  );
}
