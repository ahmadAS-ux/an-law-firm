"use client";
import Image from "next/image";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { useI18n } from "@/contexts/language-context";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { lang, t } = useI18n();
  return (
    <div className="min-h-screen">
      <div className="flex items-center justify-between gap-3 px-6 pt-6">
        <div className="flex min-w-0 items-center gap-3">
          <Image src="/logo.png" alt="" width={40} height={40} className="object-contain" unoptimized priority />
          <span className="min-w-0 text-sm font-semibold">{lang === "ar" ? t("settings.firmNameAr") : <bdi dir="ltr">{t("settings.firmNameEn")}</bdi>}</span>
        </div>
        <LanguageSwitcher compact />
      </div>
      {children}
    </div>
  );
}
