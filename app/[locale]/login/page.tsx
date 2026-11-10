import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { currentUser } from "@/auth";
import { DemoBanner } from "@/components/DemoBanner";
import { LoginForm } from "@/components/LoginForm";
import { ArchImage } from "@/components/ArchImage";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("login"), robots: { index: false } };
}

function safeNext(n?: string) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/app";
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const next = safeNext((await searchParams).next);
  if (await currentUser()) redirect({ href: next, locale });
  const t = await getTranslations("login");
  const c = await getTranslations("common");

  return (
    <div className="min-h-screen bg-cream">
      <DemoBanner />
      <header className="border-b-2 border-ink">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-4">
          <Link href="/" className="font-display text-4xl leading-none text-terracotta no-underline">
            {c("brand")}
          </Link>
        </div>
      </header>
      <main id="main" className="max-w-[1000px] mx-auto px-4 sm:px-8 py-12 flex flex-wrap gap-10 items-center">
        <section className="ruled flex-[1_1_420px] min-w-0 p-6 sm:p-9 bg-paper border-2 border-ink shadow-[8px_8px_0_#1F5B5B] flex flex-col gap-5">
          <h1 className="m-0 font-display text-5xl">{t("h1")}</h1>
          <p className="m-0 leading-[1.9]">{t("lead")}</p>
          <LoginForm next={next} />
        </section>
        <ArchImage img="basket" alt="" radius={150} className="flex-[1_1_300px] min-w-0 h-[380px] hidden md:block" shadow="10px 10px 0 #E3A72F" />
      </main>
    </div>
  );
}
