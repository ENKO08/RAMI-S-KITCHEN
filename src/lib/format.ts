export const cedis = (n: number) =>
  `GH₵ ${n.toLocaleString("en-GH", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const uid = (prefix = "") =>
  prefix +
  (typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36));

export const shortId = (id: string) => id.replace(/-/g, "").slice(-6).toUpperCase();

/** Normalise Ghana numbers to 233XXXXXXXXX for Arkesel. */
export function toGhanaMsisdn(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (/^233\d{9}$/.test(digits)) return digits;
  if (/^0\d{9}$/.test(digits)) return "233" + digits.slice(1);
  if (/^\d{9}$/.test(digits)) return "233" + digits;
  return null;
}

export const timeAgo = (iso: string) => {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString("en-GH", { day: "numeric", month: "short" });
};
