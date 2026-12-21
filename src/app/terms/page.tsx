import type { Metadata } from "next";
import { PolicyPage } from "@/components/SubpageShell";
import { POLICY_UPDATED, TERMS } from "@/content/policies";

export const metadata: Metadata = { title: "Terms & conditions | Rami's, Tamale", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return <PolicyPage {...TERMS} updated={POLICY_UPDATED} />;
}
