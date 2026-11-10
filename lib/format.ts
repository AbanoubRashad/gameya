/** Formatting at the edges only. Money in, piasters; out, localized strings. */
export type Locale = "ar" | "en";

const tag = (locale: Locale) => (locale === "ar" ? "ar-EG" : "en-US");

export function formatNumber(x: number, locale: Locale, digits = 0): string {
  return new Intl.NumberFormat(tag(locale), { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(x);
}

/** Piasters → "٢٬٠٠٠" (rounded EGP). Use `digits: 2` for exact ledger values. */
export function formatEGP(piasters: number, locale: Locale, digits = 0): string {
  return formatNumber(piasters / 100, locale, digits);
}

/** Piasters → "٢٬٠٠٠ ج" / "EGP 2,000". */
export function money(piasters: number, locale: Locale, digits = 0): string {
  const n = formatEGP(piasters, locale, digits);
  return locale === "ar" ? `${n} ج` : `EGP ${n}`;
}

/** Signed percentage with one decimal: +٨٪ / −٢٫٧٪ */
export function formatPct(pct: number, locale: Locale, signed = true): string {
  const abs = formatNumber(Math.round(Math.abs(pct) * 10) / 10, locale, 1);
  const sign = !signed || pct === 0 ? "" : pct > 0 ? "+" : "−";
  return locale === "ar" ? `${sign}${abs}٪` : `${sign}${abs}%`;
}

export function monthName(d: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { month: "long", timeZone: "UTC" }).format(d);
}

export function monthYear(d: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

/** "١ ديسمبر" */
export function dayMonth(d: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
}

/** "الثلاثاء ١٠ نوفمبر" */
export function weekdayDayMonth(d: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(tag(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Cairo" }).format(d);
}

export function startOfDayUTC(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Whole days from `a` to `b` (b − a), by UTC calendar day. */
export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDayUTC(b).getTime() - startOfDayUTC(a).getTime()) / 86_400_000);
}

/** "مريم ع." — fellow members are anonymised to first name + initial. */
export function anonymize(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? "";
  return `${parts[0]} ${parts[1].charAt(0)}.`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** Normalise Egyptian mobile numbers to E.164 (+201XXXXXXXXX). Accepts Arabic-Indic digits. */
export function normalizePhone(input: string): string | null {
  const ascii = input.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[^\d+]/g, "");
  let digits = ascii.replace(/^\+/, "");
  if (digits.startsWith("0020")) digits = digits.slice(2);
  if (digits.startsWith("01") && digits.length === 11) digits = "2" + digits;
  if (/^201[0125]\d{8}$/.test(digits)) return "+" + digits;
  return null;
}
