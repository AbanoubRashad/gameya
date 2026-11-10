import { cx } from "@/lib/cx";

/** Rotated rubber stamp. Round ("اتسجلت", "بعد ٣ أيام") or rectangular (ledger: مدفوع / لسه …). */
export function Stamp({
  children,
  color = "#A63F1F",
  tilt = -12,
  round = false,
  size = 110,
  className,
  animate = false,
}: {
  children: React.ReactNode;
  color?: string;
  tilt?: number;
  round?: boolean;
  size?: number;
  className?: string;
  animate?: boolean;
}) {
  if (round) {
    return (
      <span
        className={cx("stamp rounded-full leading-[1.2]", animate && "animate-stamp", className)}
        style={{ width: size, height: size, border: `3px solid ${color}`, color, transform: `rotate(${tilt}deg)` }}
      >
        <span>{children}</span>
      </span>
    );
  }
  return (
    <span
      className={cx("stamp min-w-[86px] px-[10px] py-1 text-[17px] whitespace-nowrap", className)}
      style={{ border: `2px solid ${color}`, color, transform: `rotate(${tilt}deg)` }}
    >
      {children}
    </span>
  );
}

export const STAMP_COLORS = {
  PAID: "#1F5B5B",
  PROCESSING: "#B26B00",
  DUE: "#A63F1F",
  LATE: "#A63F1F",
  COVERED: "#6B5444",
} as const;
