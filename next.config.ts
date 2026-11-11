import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@react-pdf/renderer"],
  images: { formats: ["image/avif", "image/webp"] },
  // Files read at runtime from disk.
  outputFileTracingIncludes: {
    "/api/contract/[membershipId]": ["./assets/fonts/**"],
    "/[locale]/blog": ["./content/blog/**"],
    "/[locale]/blog/[slug]": ["./content/blog/**"],
    "/sitemap.xml": ["./content/blog/**"],
  },
  webpack(config, { dev }) {
    // Writing e2e screenshots must not trigger dev reloads.
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/tests/**", "**/test-results/**", "**/playwright-report/**", "**/design-reference/**"],
      };
    }
    return config;
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
