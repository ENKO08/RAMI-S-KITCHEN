/** Business details shown across the site. Edit here and every page updates. */
export const SITE = {
  name: "Rami's",
  tagline: "Juice • Salads • Food • Groceries",
  city: "Tamale, Northern Region, Ghana",
  phones: ["0203162429", "0244059203"],
  hours: ["Mon – Sat: 8:00 am – 9:00 pm", "Sunday: 12:00 pm – 8:00 pm"],
  /** Optional public email shown in the footer and help page. Leave "" to hide. */
  email: "",
  /** Full links to Rami's social pages. Empty ones are hidden. */
  socials: {
    facebook: "",
    instagram: "",
    tiktok: "",
    x: "",
  } as Record<"facebook" | "instagram" | "tiktok" | "x", string>,
};

export const SOCIAL_LABELS = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", x: "X (Twitter)" } as const;

/** 0244059203 → "024 405 9203" */
export const prettyPhone = (p: string) => p.replace(/^(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3");
/** 0244059203 → "+233244059203" for tel: links */
export const telLink = (p: string) => `tel:+233${p.replace(/^0/, "")}`;
/** 0244059203 → WhatsApp chat link */
export const whatsappLink = (p: string) => `https://wa.me/233${p.replace(/^0/, "")}`;
