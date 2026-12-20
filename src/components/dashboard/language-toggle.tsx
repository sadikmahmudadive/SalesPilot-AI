"use client";

import { Languages } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n/context";

/** Switches the dashboard interface between English (`en`) and Bangla (`bn`). */
export function LanguageToggle() {
  const { locale, toggleLocale, t } = useLocale();
  const label = locale === "en" ? t("header.switchToBangla") : t("header.switchToEnglish");

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={toggleLocale}
      aria-label={label}
      title={label}
      className="gap-1.5 px-2.5 text-xs font-medium"
    >
      <Languages className="size-3.5" aria-hidden="true" />
      <span>{locale === "en" ? "বাংলা" : "EN"}</span>
    </Button>
  );
}
