"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Circle,
  Database,
  Loader2,
  MessageCircle,
  PackagePlus,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiFetch } from "@/lib/api/client";
import { useLocale } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import type { SetupStatus } from "@/services/dashboard/setup-status-model";

interface SetupChecklistProps {
  organizationName: string;
  status: SetupStatus;
  canLoadDemo: boolean;
}

interface ChecklistStep {
  id: keyof SetupStatus;
  titleKey: MessageKey;
  descKey: MessageKey;
  ctaKey: MessageKey;
  href: string;
  icon: typeof MessageCircle;
}

const STEPS: readonly ChecklistStep[] = [
  {
    id: "channelConnected",
    titleKey: "setup.step.channelConnected.title",
    descKey: "setup.step.channelConnected.desc",
    ctaKey: "setup.step.channelConnected.cta",
    href: "/integrations",
    icon: MessageCircle,
  },
  {
    id: "hasProducts",
    titleKey: "setup.step.hasProducts.title",
    descKey: "setup.step.hasProducts.desc",
    ctaKey: "setup.step.hasProducts.cta",
    href: "/products/new",
    icon: PackagePlus,
  },
  {
    id: "hasAgent",
    titleKey: "setup.step.hasAgent.title",
    descKey: "setup.step.hasAgent.desc",
    ctaKey: "setup.step.hasAgent.cta",
    href: "/agents/new",
    icon: Bot,
  },
  {
    id: "hasTestMessage",
    titleKey: "setup.step.hasTestMessage.title",
    descKey: "setup.step.hasTestMessage.desc",
    ctaKey: "setup.step.hasTestMessage.cta",
    href: "/agents",
    icon: Send,
  },
];

export function SetupChecklist({
  organizationName,
  status,
  canLoadDemo,
}: SetupChecklistProps) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [loadingDemo, setLoadingDemo] = useState(false);

  const completedCount = STEPS.filter((s) => status[s.id]).length;
  const progressPct = Math.round((completedCount / STEPS.length) * 100);

  async function handleLoadDemoData() {
    if (loadingDemo || !canLoadDemo) return;
    setLoadingDemo(true);
    try {
      await apiFetch<{ demo: { alreadyLoaded: boolean } }>("/api/dashboard/demo-data", {
        method: "POST",
      });
      toast.success(t("setup.demo.success"));
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t("setup.demo.error");
      toast.error(msg);
    } finally {
      setLoadingDemo(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <Card>
        <CardHeader className="border-b pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg">
                {locale === "bn"
                  ? `${organizationName} — ${t("setup.titleSuffix")}`
                  : `${t("setup.titlePrefix")} ${organizationName} ${t("setup.titleSuffix")}`}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">{t("setup.subtitle")}</p>
            </div>
            <Badge variant="secondary" className="tabular-nums">
              {completedCount} {t("setup.of")} {STEPS.length} {t("setup.doneSuffix")}
            </Badge>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-brand transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </CardHeader>

        <CardContent className="divide-y p-0">
          {STEPS.map((step) => {
            const done = status[step.id];
            const Icon = step.icon;
            return (
              <div
                key={step.id}
                className={cn(
                  "flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between",
                  done && "bg-muted/20",
                )}
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    {done ? (
                      <CheckCircle2 className="size-5 text-brand" aria-label="Completed" />
                    ) : (
                      <Circle className="size-5 text-muted-foreground/50" aria-label="Pending" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      <p
                        className={cn(
                          "text-sm font-medium",
                          done && "text-muted-foreground line-through",
                        )}
                      >
                        {t(step.titleKey)}
                      </p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {t(step.descKey)}
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant={done ? "ghost" : "outline"}
                  className="shrink-0 self-start sm:self-center"
                  asChild
                >
                  <Link href={step.href} prefetch={false}>
                    {done ? t("setup.open") : t(step.ctaKey)}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <Card className="border-brand/30 bg-brand/[0.03]">
          <CardHeader className="pb-2">
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-brand/15 text-brand">
              <Sparkles className="size-4.5" aria-hidden="true" />
            </div>
            <CardTitle className="text-base">{t("setup.demo.title")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p className="leading-relaxed">{t("setup.demo.desc")}</p>
            <Button
              type="button"
              onClick={handleLoadDemoData}
              disabled={loadingDemo || !canLoadDemo}
              className="w-full bg-brand text-brand-foreground hover:bg-brand/90"
            >
              {loadingDemo ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t("setup.demo.loading")}
                </>
              ) : (
                <>
                  <Database className="size-4" aria-hidden="true" />
                  {t("setup.demo.button")}
                </>
              )}
            </Button>
            {!canLoadDemo && (
              <p className="text-xs text-muted-foreground">{t("setup.demo.permissionNote")}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("setup.next.title")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p>{t("setup.next.desc")}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
