import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  MessageSquare,
  Package,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Zap,
} from "lucide-react";

import { WhatsAppDemoPlayer } from "@/components/landing/whatsapp-demo-player";
import { Logo } from "@/components/shared/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "SalesPilot AI — AI Sales & WhatsApp Commerce Workspace",
  description:
    "Answer WhatsApp and Messenger customers in seconds, check live stock, create orders, and hand off to your team from one calm workspace.",
};

const FEATURES = [
  {
    icon: MessageSquare,
    title: "WhatsApp & Messenger Unified Inbox",
    description:
      "Connect your official WhatsApp Business number and Facebook Page. Every customer thread lands in one real-time workspace.",
  },
  {
    icon: Bot,
    title: "AI Sales Agent with Live Catalog",
    description:
      "AI answers product questions using your real catalog, variants, and stock counts — never guessing availability or prices.",
  },
  {
    icon: ShoppingCart,
    title: "Instant Draft Orders & Payment Links",
    description:
      "Turn chat conversations into confirmed COD or online-paid orders (SSLCommerz, aamarPay, UddoktaPay) in seconds.",
  },
  {
    icon: Package,
    title: "Synced Inventory & Stock Reservations",
    description:
      "Reserve stock automatically on order creation, track low-stock thresholds, and keep channels in sync.",
  },
  {
    icon: Truck,
    title: "One-Click Courier Booking",
    description:
      "Book shipments with Pathao, Steadfast, or RedX directly from the order screen with automatic tracking updates.",
  },
  {
    icon: BarChart3,
    title: "Human Takeover & Live Analytics",
    description:
      "Hand any conversation between AI and human agents with one click, while tracking revenue, conversion, and response times.",
  },
];

const PRICING_TIERS = [
  {
    name: "Starter",
    price: "$0",
    period: "/month",
    description: "Everything a solo seller needs to start automating WhatsApp & Messenger sales.",
    cta: "Start free",
    highlighted: false,
    features: [
      "1 WhatsApp or Messenger channel",
      "Up to 250 AI replies / month",
      "Unified Inbox & Customer CRM",
      "Product catalog, inventory & orders",
      "Human takeover at any time",
    ],
  },
  {
    name: "Growth",
    price: "$29",
    period: "/month",
    description: "For growing online stores handling daily customer inquiries and courier dispatches.",
    cta: "Start free",
    highlighted: true,
    features: [
      "WhatsApp + Messenger connected",
      "Up to 5,000 AI replies / month",
      "Payment links & COD tracking",
      "Pathao, Steadfast & RedX booking",
      "Follow-up automations & analytics",
    ],
  },
  {
    name: "Scale",
    price: "$79",
    period: "/month",
    description: "For high-volume commerce teams needing multi-agent workflows and priority support.",
    cta: "Start free",
    highlighted: false,
    features: [
      "Unlimited team members",
      "Up to 25,000 AI replies / month",
      "Custom AI agents & voice support",
      "Webhook automations & audit logs",
      "Dedicated onboarding support",
    ],
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="SalesPilot AI home" className="shrink-0">
            <Logo size="sm" />
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
          >
            <a href="#demo" className="transition-colors hover:text-foreground">
              60s Demo
            </a>
            <a href="#features" className="transition-colors hover:text-foreground">
              What it does
            </a>
            <a href="#pricing" className="transition-colors hover:text-foreground">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button size="sm" className="bg-brand text-brand-foreground hover:bg-brand/90" asChild>
              <Link href="/register">Start free</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[48px_48px] opacity-45 mask-[radial-gradient(ellipse_at_top,black,transparent_75%)]"
          />
          <div className="relative mx-auto max-w-5xl px-5 py-16 text-center sm:px-8 sm:py-24">
            <Badge variant="outline" className="mb-5 gap-1.5 px-3 py-1 text-xs">
              <Zap className="size-3.5 text-brand" aria-hidden="true" />
              Official WhatsApp Cloud API &amp; Messenger Commerce
            </Badge>

            <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Turn WhatsApp &amp; Messenger chats into confirmed orders automatically.
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              SalesPilot AI answers customer questions from your live inventory, creates orders with
              payment links or Cash on Delivery, books couriers, and hands off to your team when a
              human touch is needed.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                className="bg-brand px-6 text-brand-foreground hover:bg-brand/90"
                asChild
              >
                <Link href="/register">
                  Start free
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <a href="#demo">Watch 60-second demo</a>
              </Button>
            </div>

            <p className="mt-4 text-xs text-muted-foreground">
              Free Starter plan · No credit card required · Ready in minutes
            </p>
          </div>
        </section>

        {/* 60-second Demo */}
        <section id="demo" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-8 sm:py-20">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">
              60-second walkthrough
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
              See SalesPilot AI answer a WhatsApp customer
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Watch how an incoming WhatsApp message triggers a real stock check, creates a draft
              order, and seamlessly hands over to your team.
            </p>
          </div>

          <WhatsAppDemoPlayer />
        </section>

        {/* Capabilities / Meta App Review clarity */}
        <section id="features" className="border-y bg-muted/30">
          <div className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-8 sm:py-20">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                  Built for modern sellers
                </p>
                <h2 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
                  One calm workspace for messaging, orders &amp; stock
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Every message, product variant, customer record, and shipment stays connected —
                  giving sellers full visibility and customers instant replies.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-brand" aria-hidden="true" />
                <span>Opt-in messaging · Full human control</span>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card key={feature.title} className="bg-background">
                    <CardHeader className="pb-2">
                      <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
                        <Icon className="size-4.5" aria-hidden="true" />
                      </div>
                      <CardTitle className="text-base">{feature.title}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Pricing</p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
              Start free, upgrade as your orders grow
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Simple monthly plans with no setup fees. Try the full workspace free before
              committing.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <Card
                key={tier.name}
                className={
                  tier.highlighted
                    ? "relative flex flex-col border-brand shadow-md"
                    : "flex flex-col"
                }
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-lg">{tier.name}</CardTitle>
                    {tier.highlighted && (
                      <Badge className="bg-brand text-brand-foreground">Most popular</Badge>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-3xl font-bold tracking-tight">{tier.price}</span>
                    <span className="text-sm text-muted-foreground">{tier.period}</span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{tier.description}</p>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between gap-6">
                  <ul className="space-y-2.5 text-sm">
                    {tier.features.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    className={
                      tier.highlighted
                        ? "w-full bg-brand text-brand-foreground hover:bg-brand/90"
                        : "w-full"
                    }
                    variant={tier.highlighted ? "default" : "outline"}
                    asChild
                  >
                    <Link href="/register">{tier.cta}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="border-t bg-muted/30">
          <div className="mx-auto flex max-w-4xl flex-col items-center px-5 py-14 text-center sm:px-8 sm:py-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Ready to let AI handle routine customer chats?
            </h2>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
              Create your workspace in under a minute, add your products, and connect your WhatsApp
              or Messenger channel.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                className="bg-brand px-6 text-brand-foreground hover:bg-brand/90"
                asChild
              >
                <Link href="/register">
                  Start free
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="ghost" asChild>
                <Link href="/login">Sign in to workspace</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs text-muted-foreground sm:flex-row sm:px-8">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span>· AI sales &amp; operations workspace</span>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-5">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy Policy
            </Link>
            <Link href="/data-deletion" className="hover:text-foreground">
              Data deletion
            </Link>
            <Link href="/login" className="hover:text-foreground">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-foreground">
              Start free
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
