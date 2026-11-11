// Generates PWA icons and 1200×630 Open Graph JPEGs from the illustrations.
// Run: node scripts/make-assets.mjs
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const sharp = require(require.resolve("sharp", { paths: [require.resolve("next")] }));

fs.mkdirSync("public/icons", { recursive: true });

// Icon: terracotta tile, cream arched window, mustard basket line — the brand's signature shapes.
const icon = (size, maskable = false) => {
  const pad = maskable ? size * 0.12 : 0;
  const s = size - pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${maskable ? 0 : size * 0.18}" fill="#A63F1F"/>
  <g transform="translate(${pad},${pad})">
    <path d="M${s * 0.27} ${s * 0.82} V${s * 0.47} A${s * 0.23} ${s * 0.23} 0 0 1 ${s * 0.73} ${s * 0.47} V${s * 0.82} Z" fill="#F3E6CF" stroke="#2A1E17" stroke-width="${s * 0.035}"/>
    <line x1="${s * 0.5}" y1="${s * 0.14}" x2="${s * 0.5}" y2="${s * 0.5}" stroke="#2A1E17" stroke-width="${s * 0.025}"/>
    <path d="M${s * 0.39} ${s * 0.5} h${s * 0.22} l-${s * 0.03} ${s * 0.13} h-${s * 0.16} z" fill="#E3A72F" stroke="#2A1E17" stroke-width="${s * 0.025}" stroke-linejoin="round"/>
  </g>
</svg>`;
};

fs.writeFileSync("public/icons/icon.svg", icon(512));
for (const [name, size, mask] of [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
]) {
  await sharp(Buffer.from(icon(size, mask))).png().toFile(`public/icons/${name}`);
}

for (const img of ["balcony", "basket", "calendar", "envelopes", "jar", "school", "stairs"]) {
  const src = `public/images/${img === "balcony" ? "balcony-canva" : img}.webp`;
  await sharp(src).resize(1200, 630, { fit: "cover", position: "attention" }).jpeg({ quality: 82 }).toFile(`public/images/og-${img}.jpg`);
}
console.log("assets ok");
