import type { Role } from "@/lib/security/permissions";

export const LOCALES = ["en", "bn"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_STORAGE_KEY = "sp.locale";

export const NAV_LABELS_BN: Readonly<Record<string, string>> = {
  "/dashboard": "ওভারভিউ",
  "/inbox": "ইউনিফাইড ইনবক্স",
  "/agents": "এআই এজেন্ট",
  "/customers": "কাস্টমার",
  "/products": "পণ্য",
  "/inventory": "ইনভেন্টরি",
  "/orders": "অর্ডার",
  "/voice": "ভয়েস কল",
  "/automations": "অটোমেশন",
  "/analytics": "অ্যানালিটিক্স",
  "/integrations": "ইন্টিগ্রেশন",
  "/settings": "সেটিংস",
};

export const ROLE_LABELS_BN: Readonly<Record<Role, string>> = {
  owner: "মালিক",
  admin: "অ্যাডমিন",
  agent: "এজেন্ট",
  viewer: "দর্শক",
};

const EN_MESSAGES = {
  "nav.skipToContent": "Skip to content",
  "nav.toggleSidebar": "Toggle sidebar",
  "nav.soon": "Soon",
  "header.switchToBangla": "বাংলায় দেখুন (Switch to Bangla)",
  "header.switchToEnglish": "Switch to English",
  "userMenu.accountMenu": "Account menu",
  "userMenu.noEmail": "No email on file",
  "userMenu.role": "Role",
  "userMenu.settings": "Settings",
  "userMenu.signOut": "Sign out",
  "userMenu.signingOut": "Signing out...",
  "dashboard.welcome": "Welcome",
  "dashboard.standingPrefix": "Here is where",
  "dashboard.standingSuffix": "stands today.",
  "setup.titlePrefix": "Get",
  "setup.titleSuffix": "ready in 10 minutes",
  "setup.subtitle": "Complete these four steps to start answering customers automatically.",
  "setup.doneSuffix": "done",
  "setup.of": "of",
  "setup.open": "Open",
  "setup.step.channelConnected.title": "Connect WhatsApp or your Facebook Page",
  "setup.step.channelConnected.desc":
    "Link your WhatsApp Business number or Facebook Page so customer messages land in your Unified Inbox.",
  "setup.step.channelConnected.cta": "Connect channel",
  "setup.step.hasProducts.title":
    "Add products, or import them from CSV or a Facebook catalog",
  "setup.step.hasProducts.desc":
    "Add your catalog items with prices and stock counts so your AI agent gives accurate answers.",
  "setup.step.hasProducts.cta": "Add products",
  "setup.step.hasAgent.title": "Create an AI agent from a template",
  "setup.step.hasAgent.desc":
    "Start with a Retail, Wholesale, or Support template and customize your brand tone in seconds.",
  "setup.step.hasAgent.cta": "Create agent",
  "setup.step.hasTestMessage.title": "Send a test message to yourself",
  "setup.step.hasTestMessage.desc":
    "Try a simulated customer conversation in the agent test console or reply in your inbox.",
  "setup.step.hasTestMessage.cta": "Send test message",
  "setup.demo.title": "Want to try it before connecting?",
  "setup.demo.desc":
    "Load realistic sample products, customers, WhatsApp & Messenger threads, and orders so you can test the Unified Inbox and Order flow right away.",
  "setup.demo.button": "Load demo data",
  "setup.demo.loading": "Loading demo data…",
  "setup.demo.permissionNote": "Ask a workspace owner or admin to load demo data.",
  "setup.demo.success": "Demo data loaded — explore Inbox, Products, and Orders!",
  "setup.demo.error": "Could not load demo data. Please try again.",
  "setup.next.title": "What happens next",
  "setup.next.desc":
    "As soon as you add products, load demo data, or receive your first message, this page automatically switches to your live business overview.",
  "kpi.customers": "Customers",
  "kpi.leads": "Leads",
  "kpi.products": "Products",
  "kpi.lowStock": "Low stock",
  "kpi.ordersToday": "Orders today",
  "kpi.revenueMonth": "Revenue this month (paid + COD collected)",
  "kpi.conversations": "Conversations",
  "kpi.voiceCalls": "Voice calls",
  "kpi.link.customers": "View customers",
  "kpi.link.leads": "View all customers",
  "kpi.link.products": "View products",
  "kpi.link.lowStock": "View low stock",
  "kpi.link.orders": "View orders",
  "kpi.link.inbox": "View inbox",
  "kpi.link.voice": "View voice calls",
} as const;

export type MessageKey = keyof typeof EN_MESSAGES;

const BN_MESSAGES: Record<MessageKey, string> = {
  "nav.skipToContent": "মূল অংশে যান",
  "nav.toggleSidebar": "সাইডবার পরিবর্তন করুন",
  "nav.soon": "শীঘ্রই",
  "header.switchToBangla": "বাংলায় দেখুন",
  "header.switchToEnglish": "Switch to English",
  "userMenu.accountMenu": "অ্যাকাউন্ট মেনু",
  "userMenu.noEmail": "ইমেইল নেই",
  "userMenu.role": "ভূমিকা",
  "userMenu.settings": "সেটিংস",
  "userMenu.signOut": "সাইন আউট",
  "userMenu.signingOut": "সাইন আউট হচ্ছে...",
  "dashboard.welcome": "স্বাগতম",
  "dashboard.standingPrefix": "আজকে",
  "dashboard.standingSuffix": "-এর বর্তমান অবস্থা দেখুন।",
  "setup.titlePrefix": "",
  "setup.titleSuffix": "১০ মিনিটে প্রস্তুত করুন",
  "setup.subtitle": "স্বয়ংক্রিয়ভাবে কাস্টমারদের উত্তর দেওয়া শুরু করতে এই চারটি ধাপ সম্পন্ন করুন।",
  "setup.doneSuffix": "সম্পন্ন",
  "setup.of": "এর মধ্যে",
  "setup.open": "খুলুন",
  "setup.step.channelConnected.title": "WhatsApp বা আপনার Facebook Page যুক্ত করুন",
  "setup.step.channelConnected.desc":
    "আপনার WhatsApp Business নম্বর বা Facebook Page সংযুক্ত করুন যাতে কাস্টমারের মেসেজ ইউনিফাইড ইনবক্সে আসে।",
  "setup.step.channelConnected.cta": "চ্যানেল যুক্ত করুন",
  "setup.step.hasProducts.title": "পণ্য যোগ করুন, অথবা CSV / Facebook ক্যাটালগ থেকে ইমপোর্ট করুন",
  "setup.step.hasProducts.desc":
    "সঠিক দাম ও স্টক জানাতে আপনার পণ্যের তালিকা, দাম এবং স্টকের পরিমাণ যোগ করুন।",
  "setup.step.hasProducts.cta": "পণ্য যোগ করুন",
  "setup.step.hasAgent.title": "টেমপ্লেট থেকে একটি AI এজেন্ট তৈরি করুন",
  "setup.step.hasAgent.desc":
    "Retail, Wholesale বা Support টেমপ্লেট বেছে নিয়ে কয়েক সেকেন্ডেই আপনার ব্যবসার উপযোগী AI তৈরি করুন।",
  "setup.step.hasAgent.cta": "এজেন্ট তৈরি করুন",
  "setup.step.hasTestMessage.title": "নিজেকে একটি টেস্ট মেসেজ পাঠান",
  "setup.step.hasTestMessage.desc":
    "এজেন্ট টেস্ট কনসোলে কাস্টমার কথোপকথন পরীক্ষা করুন অথবা ইনবক্স থেকে উত্তর দিন।",
  "setup.step.hasTestMessage.cta": "টেস্ট মেসেজ পাঠান",
  "setup.demo.title": "আসল নম্বর যুক্ত করার আগে পরীক্ষা করে দেখতে চান?",
  "setup.demo.desc":
    "নমুনা পণ্য, কাস্টমার, WhatsApp ও Messenger চ্যাট এবং অর্ডার লোড করে এখনই ইউনিফাইড ইনবক্স ও অর্ডার ফ্লো ব্যবহার করে দেখুন।",
  "setup.demo.button": "ডেমো ডেটা লোড করুন",
  "setup.demo.loading": "ডেমো ডেটা লোড হচ্ছে…",
  "setup.demo.permissionNote": "ডেমো ডেটা লোড করতে ওয়ার্কস্পেস মালিক বা অ্যাডমিনকে বলুন।",
  "setup.demo.success": "ডেমো ডেটা লোড হয়েছে — ইনবক্স, পণ্য ও অর্ডার ঘুরে দেখুন!",
  "setup.demo.error": "ডেমো ডেটা লোড করা যায়নি। আবার চেষ্টা করুন।",
  "setup.next.title": "এরপর কী হবে",
  "setup.next.desc":
    "আপনি পণ্য যোগ করলে, ডেমো ডেটা লোড করলে বা প্রথম মেসেজ পেলে এই পেজ স্বয়ংক্রিয়ভাবে লাইভ বিজনেস ওভারভিউতে চলে যাবে।",
  "kpi.customers": "কাস্টমার",
  "kpi.leads": "লিড",
  "kpi.products": "পণ্য",
  "kpi.lowStock": "কম স্টক",
  "kpi.ordersToday": "আজকের অর্ডার",
  "kpi.revenueMonth": "এই মাসের আয় (পেইড + COD)",
  "kpi.conversations": "কথোপকথন",
  "kpi.voiceCalls": "ভয়েস কল",
  "kpi.link.customers": "কাস্টমার দেখুন",
  "kpi.link.leads": "সব কাস্টমার দেখুন",
  "kpi.link.products": "পণ্য দেখুন",
  "kpi.link.lowStock": "কম স্টক দেখুন",
  "kpi.link.orders": "অর্ডার দেখুন",
  "kpi.link.inbox": "ইনবক্স দেখুন",
  "kpi.link.voice": "ভয়েস কল দেখুন",
};

export function translate(locale: Locale, key: MessageKey): string {
  return locale === "bn" ? BN_MESSAGES[key] : EN_MESSAGES[key];
}

export function navLabel(locale: Locale, href: string, fallback: string): string {
  if (locale !== "bn") return fallback;
  return NAV_LABELS_BN[href] ?? fallback;
}

export function roleLabel(locale: Locale, role: Role, fallback: string): string {
  if (locale !== "bn") return fallback;
  return ROLE_LABELS_BN[role] ?? fallback;
}
