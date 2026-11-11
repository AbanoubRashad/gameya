import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { btn } from "@/lib/cx";

/** Empty / error states in the same "balcony" style: arched illustration, Ruqaa heading, pill CTA. */
export function StatusPage({
  title,
  body,
  cta,
  href = "/",
  image = "/images/basket.webp",
  code,
  action,
}: {
  title: string;
  body: string;
  cta?: string;
  href?: string;
  image?: string;
  code?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="py-12 flex flex-col items-center text-center gap-5">
      <div className="relative w-[240px] max-w-full h-[280px] border-[3px] border-ink rounded-t-[120px] overflow-hidden shadow-[10px_10px_0_#1F5B5B]">
        <Image src={image} alt="" fill sizes="240px" className="object-cover" />
        {code && (
          <span className="absolute bottom-3 inset-x-0 mx-auto w-fit stamp px-3 py-1 border-2 border-cream text-cream bg-ink/60 -rotate-6 text-2xl">
            {code}
          </span>
        )}
      </div>
      <h1 className="m-0 font-display text-[clamp(36px,7vw,56px)] leading-[1.2]">{title}</h1>
      <p className="m-0 max-w-[480px] leading-[1.9]">{body}</p>
      {action ?? (cta && <Link href={href} className={btn("terracotta", "lg")}>{cta}</Link>)}
    </section>
  );
}
