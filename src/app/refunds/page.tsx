import type { Metadata } from "next";
import { PolicyPage } from "@/components/SubpageShell";
import { POLICY_UPDATED, REFUNDS } from "@/content/policies";

export const metadata: Metadata = { title: "Refund policy | Rami's, Tamale", alternates: { canonical: "/refunds" } };

export default function RefundsPage() {
  return <PolicyPage {...REFUNDS} updated={POLICY_UPDATED} />;
}
