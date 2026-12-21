import type { Metadata } from "next";
import { PolicyPage } from "@/components/SubpageShell";
import { DELIVERY, POLICY_UPDATED } from "@/content/policies";

export const metadata: Metadata = { title: "Delivery & returns | Rami's, Tamale", alternates: { canonical: "/delivery" } };

export default function DeliveryPage() {
  return <PolicyPage {...DELIVERY} updated={POLICY_UPDATED} />;
}
