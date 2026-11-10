import Image from "next/image";
import { cx } from "@/lib/cx";

export const IMAGES = {
  balcony: { src: "/images/balcony-canva.webp", w: 443, h: 549 },
  basket: { src: "/images/basket.webp", w: 1200, h: 896 },
  calendar: { src: "/images/calendar.webp", w: 1200, h: 669 },
  envelopes: { src: "/images/envelopes.webp", w: 1200, h: 896 },
  jar: { src: "/images/jar.webp", w: 1200, h: 896 },
  school: { src: "/images/school.webp", w: 1200, h: 896 },
  stairs: { src: "/images/stairs.webp", w: 1200, h: 896 },
} as const;
export type ImageKey = keyof typeof IMAGES;

/**
 * Illustration inside an arched window: thick ink border, rounded top, hard offset shadow.
 * `radius` is the arch radius in px (design: 210 / 190 / 180 / 130 …).
 */
export function ArchImage({
  img,
  alt,
  radius,
  className,
  shadow,
  priority,
  sizes = "(max-width: 768px) 100vw, 480px",
  objectPosition,
  borderWidth = 3,
}: {
  img: ImageKey;
  alt: string;
  radius: number;
  className?: string;
  shadow?: string;
  priority?: boolean;
  sizes?: string;
  objectPosition?: string;
  borderWidth?: 2 | 3;
}) {
  const i = IMAGES[img];
  return (
    <div
      className={cx("relative overflow-hidden border-ink", borderWidth === 3 ? "border-[3px]" : "border-2", className)}
      style={{ borderRadius: `${radius}px ${radius}px 0 0`, boxShadow: shadow }}
    >
      <Image
        src={i.src}
        alt={alt}
        fill
        priority={priority}
        sizes={sizes}
        className="object-cover"
        style={objectPosition ? { objectPosition } : undefined}
      />
    </div>
  );
}
