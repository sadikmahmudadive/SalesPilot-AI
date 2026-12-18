"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bot,
  Check,
  CheckCheck,
  PackageCheck,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  UserCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TOTAL_SECONDS = 60;

interface DemoStep {
  atSec: number;
  label: string;
  sender: "customer" | "ai" | "system";
  text: string;
  toolTag?: string;
}

const DEMO_STEPS: DemoStep[] = [
  {
    atSec: 2,
    label: "1. Customer inquiry",
    sender: "customer",
    text: "Assalamu alaikum! Is the Cotton Kurta Set (Blue, size M) in stock?",
  },
  {
    atSec: 12,
    label: "2. Live stock check",
    sender: "system",
    toolTag: "check_inventory · 12 units available · ৳1,450",
    text: "AI checked live catalog & variant stock",
  },
  {
    atSec: 17,
    label: "2. Instant AI reply",
    sender: "ai",
    text: "Wa alaikum assalam! Yes, Cotton Kurta Set (Blue, M) is in stock — 12 available at ৳1,450. Would you like Cash on Delivery or an online payment link?",
  },
  {
    atSec: 28,
    label: "3. Order details",
    sender: "customer",
    text: "Cash on Delivery please. Deliver to House 14, Road 7, Dhanmondi, Dhaka.",
  },
  {
    atSec: 36,
    label: "3. Draft order created",
    sender: "system",
    toolTag: "create_draft_order · #ORD-1042 · COD ৳1,510",
    text: "Draft order #ORD-1042 created & stock reserved",
  },
  {
    atSec: 41,
    label: "3. Order confirmation",
    sender: "ai",
    text: "Got it! Order #ORD-1042 is reserved for Dhanmondi, Dhaka (৳1,450 + ৳60 delivery). Want me to add anything else before dispatch?",
  },
  {
    atSec: 50,
    label: "4. Human handoff",
    sender: "customer",
    text: "Can you include a handwritten birthday note inside?",
  },
  {
    atSec: 55,
    label: "4. Team takeover",
    sender: "system",
    toolTag: "handoff_to_human · Summary synced to Unified Inbox",
    text: "Handed to your team with full order & chat summary",
  },
];

const CHAPTERS = [
  { sec: 0, title: "Inquiry", caption: "0:00" },
  { sec: 12, title: "Live stock", caption: "0:12" },
  { sec: 28, title: "Order & COD", caption: "0:28" },
  { sec: 50, title: "Team handoff", caption: "0:50" },
];

function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_SECONDS, Math.floor(seconds)));
  if (clamped === 60) return "1:00";
  return `0:${String(clamped).padStart(2, "0")}`;
}

/**
 * Self-contained 60-second interactive walkthrough of SalesPilot AI handling a WhatsApp customer
 * from product inquiry to live stock lookup, draft order creation, and human handoff.
 */
export function WhatsAppDemoPlayer() {
  const [elapsedSec, setElapsedSec] = useState(18);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => (prev >= TOTAL_SECONDS ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing]);

  const visibleSteps = useMemo(
    () => DEMO_STEPS.filter((step) => step.atSec <= elapsedSec),
    [elapsedSec],
  );

  const isTyping =
    playing &&
    ((elapsedSec >= 9 && elapsedSec < 17) ||
      (elapsedSec >= 33 && elapsedSec < 41) ||
      (elapsedSec >= 52 && elapsedSec < 55));

  const progressPct = Math.round((elapsedSec / TOTAL_SECONDS) * 100);

  const activeChapterIdx = CHAPTERS.reduce((acc, ch, idx) => {
    return elapsedSec >= ch.sec ? idx : acc;
  }, 0);

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-lg">
      {/* Top player bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/40 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-2.5 rounded-full bg-brand animate-pulse" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-tight sm:text-sm">
            60-second WhatsApp AI Walkthrough
          </span>
          <Badge variant="secondary" className="hidden text-[11px] sm:inline-flex">
            Live simulation
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {formatClock(elapsedSec)} / 1:00
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause demo" : "Play demo"}
          >
            {playing ? (
              <>
                <Pause className="size-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="size-3.5" aria-hidden="true" />
                <span>Play</span>
              </>
            )}
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => {
              setElapsedSec(0);
              setPlaying(true);
            }}
            aria-label="Restart demo"
            title="Restart demo"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 w-full bg-muted">
        <div
          className="h-full bg-brand transition-[width] duration-300 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Split view: WhatsApp chat + live workspace side panel */}
      <div className="grid lg:grid-cols-[1.25fr_0.9fr]">
        {/* WhatsApp thread */}
        <div className="flex flex-col justify-between border-b bg-muted/15 p-4 sm:p-6 lg:border-r lg:border-b-0">
          <div className="mb-4 flex items-center justify-between rounded-xl border bg-background px-3.5 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-full bg-brand/15 text-xs font-semibold text-brand">
                NB
              </div>
              <div>
                <p className="text-sm font-medium leading-none">Nadia Begum</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  WhatsApp · +880 17XX-XXXXXX
                </p>
              </div>
            </div>
            <Badge variant="outline" className="gap-1 text-[11px]">
              <Bot className="size-3 text-brand" aria-hidden="true" />
              {elapsedSec >= 55 ? "Human inbox" : "AI active"}
            </Badge>
          </div>

          <div
            className="min-h-[300px] space-y-3 overflow-y-auto pr-1"
            aria-live="polite"
            aria-label="Simulated WhatsApp conversation"
          >
            {visibleSteps.length === 0 ? (
              <div className="flex h-[280px] flex-col items-center justify-center text-center text-xs text-muted-foreground">
                <Sparkles className="mb-2 size-5 text-brand" aria-hidden="true" />
                Waiting for customer message on WhatsApp…
              </div>
            ) : (
              visibleSteps.map((step, i) => {
                if (step.sender === "system") {
                  return (
                    <div
                      key={`${step.atSec}-${i}`}
                      className="mx-auto flex max-w-md items-center justify-center gap-1.5 rounded-full border bg-background px-3 py-1 text-[11px] text-muted-foreground shadow-2xs"
                    >
                      <Sparkles className="size-3 shrink-0 text-brand" aria-hidden="true" />
                      <span className="truncate font-medium text-foreground">
                        {step.toolTag ?? step.text}
                      </span>
                    </div>
                  );
                }

                const isAi = step.sender === "ai";
                return (
                  <div
                    key={`${step.atSec}-${i}`}
                    className={cn("flex flex-col", isAi ? "items-end" : "items-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs sm:text-sm",
                        isAi
                          ? "rounded-br-sm bg-brand text-brand-foreground"
                          : "rounded-bl-sm border bg-background text-foreground",
                      )}
                    >
                      <p>{step.text}</p>
                      <div
                        className={cn(
                          "mt-1 flex items-center justify-end gap-1 text-[10px]",
                          isAi ? "text-brand-foreground/80" : "text-muted-foreground",
                        )}
                      >
                        <span>{isAi ? "SalesPilot AI" : "Customer"}</span>
                        {isAi && <CheckCheck className="size-3" aria-hidden="true" />}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {isTyping && (
              <div className="flex justify-end">
                <div className="rounded-2xl rounded-br-sm border bg-background px-3.5 py-2 text-xs text-muted-foreground">
                  SalesPilot AI is typing…
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right panel: what SalesPilot did behind the scenes */}
        <div className="flex flex-col justify-between bg-background p-4 sm:p-6">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Under the hood
              </p>
              <h3 className="mt-1 text-base font-semibold tracking-tight">
                Real actions, not scripted chat
              </h3>
            </div>

            <div className="space-y-2.5">
              <div
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 transition-colors",
                  elapsedSec >= 12 ? "border-brand/40 bg-brand/5" : "opacity-55",
                )}
              >
                <PackageCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                <div className="min-w-0 text-xs">
                  <p className="font-medium text-foreground">Live Inventory Check</p>
                  <p className="mt-0.5 text-muted-foreground">
                    Cotton Kurta Set (Blue · M): 12 in stock · ৳1,450
                  </p>
                </div>
                {elapsedSec >= 12 && (
                  <Check className="ml-auto size-4 shrink-0 text-brand" aria-hidden="true" />
                )}
              </div>

              <div
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 transition-colors",
                  elapsedSec >= 36 ? "border-brand/40 bg-brand/5" : "opacity-55",
                )}
              >
                <ShoppingBag className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                <div className="min-w-0 text-xs">
                  <p className="font-medium text-foreground">Draft Order #ORD-1042</p>
                  <p className="mt-0.5 text-muted-foreground">
                    COD ৳1,510 · Dhanmondi, Dhaka · Stock reserved
                  </p>
                </div>
                {elapsedSec >= 36 && (
                  <Check className="ml-auto size-4 shrink-0 text-brand" aria-hidden="true" />
                )}
              </div>

              <div
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 transition-colors",
                  elapsedSec >= 55 ? "border-brand/40 bg-brand/5" : "opacity-55",
                )}
              >
                <UserCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                <div className="min-w-0 text-xs">
                  <p className="font-medium text-foreground">Human Takeover Ready</p>
                  <p className="mt-0.5 text-muted-foreground">
                    Full transcript, customer CRM & courier booking in one inbox
                  </p>
                </div>
                {elapsedSec >= 55 && (
                  <Check className="ml-auto size-4 shrink-0 text-brand" aria-hidden="true" />
                )}
              </div>
            </div>
          </div>

          {/* Chapter jump buttons */}
          <div className="mt-6 border-t pt-4">
            <p className="mb-2 text-[11px] font-medium text-muted-foreground">Jump to moment</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
              {CHAPTERS.map((ch, idx) => (
                <button
                  key={ch.sec}
                  type="button"
                  onClick={() => {
                    setElapsedSec(ch.sec === 0 ? 2 : ch.sec);
                    setPlaying(true);
                  }}
                  className={cn(
                    "flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors",
                    activeChapterIdx === idx
                      ? "border-brand/50 bg-brand/10 font-medium text-foreground"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <span className="truncate">{ch.title}</span>
                  <span className="ml-1.5 font-mono text-[10px] opacity-75">{ch.caption}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
