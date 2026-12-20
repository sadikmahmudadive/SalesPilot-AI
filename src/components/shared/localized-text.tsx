"use client";

import { useLocale } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";

/** Renders a localized string inside Server Components without making the parent a client component. */
export function LocalizedText({ k, fallback }: { k: MessageKey; fallback?: string }) {
  const { locale, t } = useLocale();
  if (locale === "en" && fallback !== undefined) return <>{fallback}</>;
  return <>{t(k)}</>;
}
