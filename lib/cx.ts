export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

type BtnVariant = "terracotta" | "teal" | "mustard" | "outline" | "ink" | "ghost";
type BtnSize = "sm" | "md" | "lg" | "xl";

const variants: Record<BtnVariant, string> = {
  terracotta: "bg-terracotta text-cream hover:bg-terracotta-dark hover:text-cream border-2 border-transparent",
  teal: "bg-teal text-cream hover:bg-[#174848] hover:text-cream border-2 border-transparent",
  mustard: "bg-mustard text-ink hover:bg-[#d39a24] hover:text-ink border-2 border-ink",
  outline: "border-2 border-ink text-ink bg-transparent hover:bg-ink/5 hover:text-ink",
  ink: "bg-ink text-cream hover:bg-black hover:text-cream border-2 border-ink",
  ghost: "text-ink bg-transparent hover:bg-ink/5 hover:text-ink border-2 border-transparent",
};
const sizes: Record<BtnSize, string> = {
  sm: "h-11 px-5 text-[15px]",
  md: "h-12 px-[22px] text-[15px]",
  lg: "h-14 px-7 text-[17px]",
  xl: "h-[60px] px-8 text-lg",
};

/** Pill button / link classes from the design ("height: 56px; border-radius: 999px …"). */
export function btn(variant: BtnVariant = "terracotta", size: BtnSize = "lg", extra = ""): string {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-full font-bold no-underline transition-colors select-none text-center",
    variants[variant],
    sizes[size],
    extra,
  );
}
