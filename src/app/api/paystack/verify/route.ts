import { verifyPaystack } from "@/lib/paystack";
import { json } from "@/lib/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const reference = new URL(req.url).searchParams.get("reference");
  if (!reference) return json({ error: "Missing reference" }, 400);
  return json(await verifyPaystack(reference));
}
