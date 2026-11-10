"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cx } from "@/lib/cx";

/** Marketing nav link; the current page is terracotta + underlined, as in the designs. */
export function NavLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "min-h-11 inline-flex items-center",
        active ? "text-terracotta underline underline-offset-[6px]" : "text-ink no-underline hover:text-terracotta",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** App nav pill (dark when active). */
export function AppNavLink({ href, children, exact = false }: { href: string; children: React.ReactNode; exact?: boolean }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "min-h-11 inline-flex items-center px-4 rounded-full no-underline",
        active ? "bg-ink text-cream hover:text-cream" : "text-ink hover:bg-ink/5 hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}
