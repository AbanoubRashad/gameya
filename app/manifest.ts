import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "جمعية — Gameya (demo)",
    short_name: "جمعية",
    description: "جمعية رقمية: اختار دورك، واقبض في ميعادك. نسخة تجريبية لمشروع بورتفوليو.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    dir: "rtl",
    lang: "ar",
    background_color: "#F3E6CF",
    theme_color: "#A63F1F",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
