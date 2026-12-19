import type { Metadata } from "next";
import AdminPage from "@/components/admin/AdminPage";
import { RamisProvider } from "@/lib/store";

// Owner console lives only at /admin: no link to it anywhere on the storefront,
// and search engines are told not to list it. Owners sign in with Supabase Auth, and every
// admin action is re-checked on the server (signed-in user must be in public.admins).
export const metadata: Metadata = {
  title: "Rami's — Owner Admin",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function Admin() {
  return (
    <RamisProvider>
      <AdminPage />
    </RamisProvider>
  );
}
