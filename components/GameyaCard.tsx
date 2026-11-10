import { cx } from "@/lib/cx";

/** The illustrated prepaid card (pure CSS), used on /card and /app/card. */
export function GameyaCard({
  holder,
  last4,
  brand,
  className,
  balance,
}: {
  holder: string;
  last4: string;
  brand: string;
  className?: string;
  balance?: string;
}) {
  return (
    <div aria-hidden className={cx("relative w-[420px] max-w-full aspect-[420/300]", className)}>
      <div className="absolute start-[9.5%] top-[10%] w-[90%] h-[80%] rounded-[22px] bg-teal border-[3px] border-ink rotate-[8deg]" />
      <div className="group absolute start-0 top-0 w-[90%] h-[80%] rounded-[22px] bg-brick border-[3px] border-ink shadow-[10px_10px_0_#2A1E17] -rotate-[4deg] overflow-hidden p-6 flex flex-col justify-between transition-transform duration-500 hover:rotate-0">
        <div className="absolute -start-10 -bottom-20 w-[220px] h-[220px] rounded-t-[110px] border-[3px] border-mustard opacity-50" />
        <div className="absolute -start-[10px] -bottom-20 w-[160px] h-[160px] rounded-t-[80px] border-[3px] border-mustard opacity-50" />
        <div className="relative flex justify-between items-center">
          <span className="font-display text-[34px] text-cream">{brand}</span>
          <span className="w-[46px] h-[34px] rounded-md bg-mustard border-2 border-ink" />
        </div>
        <div className="relative flex flex-col gap-1 text-cream">
          {balance && <span className="font-display text-[28px] leading-none text-mustard">{balance}</span>}
          <span className="font-mono text-xl tracking-[3px]" dir="ltr">
            •••• •••• •••• {last4}
          </span>
          <span className="text-sm">{holder}</span>
        </div>
      </div>
    </div>
  );
}
