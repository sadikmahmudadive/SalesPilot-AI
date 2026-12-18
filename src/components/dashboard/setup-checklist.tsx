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
import { cn } from "@/lib/utils";
import type { SetupStatus } from "@/services/dashboard/setup-status-model";

interface SetupChecklistProps {
  organizationName: string;
  status: SetupStatus;
  canLoadDemo: boolean;
}

interface ChecklistStep {
  id: keyof SetupStatus;
  title: string;
  description: string;
  href: string;
  cta: string;
  icon: typeof MessageCircle;
}

const STEPS: readonly ChecklistStep[] = [
  {
    id: "channelConnected",
    title: "Connect WhatsApp or your Facebook Page",
    description:
      "Link your WhatsApp Business number or Facebook Page so customer messages land in your Unified Inbox.",
    href: "/integrations",
    cta: "Connect channel",
    icon: MessageCircle,
  },
  {
    id: "hasProducts",
    title: "Add products, or import them from CSV or a Facebook catalog",
    description:
      "Add your catalog items with prices and stock counts so your AI agent gives accurate answers.",
    href: "/products/new",
    cta: "Add products",
    icon: PackagePlus,
  },
  {
    id: "hasAgent",
    title: "Create an AI agent from a template",
    description:
      "Start with a Retail, Wholesale, or Support template and customize your brand tone in seconds.",
    href: "/agents/new",
    cta: "Create agent",
    icon: Bot,
  },
  {
    id: "hasTestMessage",
    title: "Send a test message to yourself",
    description:
      "Try a simulated customer conversation in the agent test console or reply in your inbox.",
    href: "/agents",
    cta: "Send test message",
    icon: Send,
  },
];

export function SetupChecklist({
  organizationName,
  status,
  canLoadDemo,
}: SetupChecklistProps) {
  const router = useRouter();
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
      toast.success("Demo data loaded — explore Inbox, Products, and Orders!");
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Could not load demo data. Please try again.";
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
                Get {organizationName} ready in 10 minutes
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Complete these four steps to start answering customers automatically.
              </p>
            </div>
            <Badge variant="secondary" className="tabular-nums">
              {completedCount} of {STEPS.length} done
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
                        {step.title}
                      </p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {step.description}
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
                    {done ? "Open" : step.cta}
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
            <CardTitle className="text-base">Want to try it before connecting?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p className="leading-relaxed">
              Load realistic sample products, customers, WhatsApp &amp; Messenger threads, and
              orders so you can test the Unified Inbox and Order flow right away.
            </p>
            <Button
              type="button"
              onClick={handleLoadDemoData}
              disabled={loadingDemo || !canLoadDemo}
              className="w-full bg-brand text-brand-foreground hover:bg-brand/90"
            >
              {loadingDemo ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Loading demo data…
                </>
              ) : (
                <>
                  <Database className="size-4" aria-hidden="true" />
                  Load demo data
                </>
              )}
            </Button>
            {!canLoadDemo && (
              <p className="text-xs text-muted-foreground">
                Ask a workspace owner or admin to load demo data.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              What happens next
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <p>
              As soon as you add products, load demo data, or receive your first message, this
              page automatically switches to your live business overview.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
