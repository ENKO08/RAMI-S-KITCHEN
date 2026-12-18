import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rami's — Juice • Salads • Food • Groceries",
    short_name: "Rami's",
    description: "Order Ghanaian dishes, cold-pressed juices and fresh fruit from Rami's, delivered across Tamale.",
    id: "/",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fafaf9",
    theme_color: "#01810a",
    categories: ["food", "shopping"],
    lang: "en-GH",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Order now", url: "/?source=app#menu" },
      { name: "Reviews", url: "/?source=app#reviews" },
    ],
  };
}
