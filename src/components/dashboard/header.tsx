"use client";

import { GlobalSearch } from "@/components/dashboard/global-search";
import { LanguageToggle } from "@/components/dashboard/language-toggle";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { StatusChip } from "@/components/dashboard/status-chip";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { UserMenu } from "@/components/dashboard/user-menu";
import { Badge } from "@/components/ui/badge";
import { visibleNavItems } from "@/config/nav";
import { useLocale } from "@/lib/i18n/context";
import { roleLabel } from "@/lib/i18n/messages";
import { ROLE_LABELS, type Role } from "@/lib/security/permissions";

interface HeaderProps {
  organizationName: string;
  role: Role;
  email: string | null;
  displayName: string | null;
}

export function Header({ organizationName, role, email, displayName }: HeaderProps) {
  const { locale } = useLocale();
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur supports-backdrop-filter:bg-background/70 sm:gap-3 sm:px-6">
      <MobileNav items={visibleNavItems(role)} />

      <div className="flex min-w-0 items-center gap-2">
        <span
          className="max-w-40 truncate text-sm font-medium sm:max-w-56"
          title={organizationName}
        >
          {organizationName}
        </span>
        <Badge variant="secondary" className="hidden sm:inline-flex">
          {roleLabel(locale, role, ROLE_LABELS[role])}
        </Badge>
      </div>

      <div className="mx-auto hidden w-full max-w-sm md:block">
        <GlobalSearch />
      </div>

      <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-0">
        <StatusChip className="hidden sm:inline-flex" />
        <LanguageToggle />
        <ThemeToggle />
        <UserMenu email={email} displayName={displayName} role={role} />
      </div>
    </header>
  );
}
