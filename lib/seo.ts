export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export function organizationJsonLd(locale: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: locale === "ar" ? "جمعية" : "Gameya",
    alternateName: "Gameya",
    url: SITE_URL,
    logo: `${SITE_URL}/icons/icon-512.png`,
    description:
      locale === "ar"
        ? "مشروع بورتفوليو لجمعية رقمية. مفيش فلوس حقيقية بتتحرك."
        : "A portfolio demo of a digital money circle. No real money moves.",
  };
}

/** JSON for an inline <script type="application/ld+json">, with "<" escaped so it can't close the tag. */
export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, String.fromCharCode(92) + "u003c");
}

/** Localised path (Arabic is the default locale and has no prefix). */
export function localePath(locale: string, path: string) {
  return locale === "ar" ? path || "/" : `/en${path === "/" ? "" : path}`;
}

/** Shared page metadata helper. */
export function pageMeta(locale: string, path: string, title: string, description?: string, image = "/images/og-balcony.jpg") {
  return {
    title,
    description,
    alternates: { canonical: localePath(locale, path), languages: { ar: localePath("ar", path), en: localePath("en", path) } },
    openGraph: { title, description, url: localePath(locale, path), images: [{ url: image, width: 1200, height: 630 }] },
  };
}
