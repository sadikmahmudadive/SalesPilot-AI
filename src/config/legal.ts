/** Shared facts for the public legal pages. */
export const LEGAL_LAST_UPDATED = "December 10, 2026";

/**
 * Public contact address shown on the privacy and data deletion pages. Set
 * NEXT_PUBLIC_CONTACT_EMAIL in Vercel (inlined at build time); without it the pages point people to
 * the business they talked to instead.
 */
export function legalContactEmail(): string | null {
  const value = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return value && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null;
}
