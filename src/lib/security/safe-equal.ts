/**
 * Constant-time string comparison for webhook secrets and signatures. Server-only.
 *
 * Compares SHA-256 digests, so neither the content nor the length of the expected value leaks
 * through timing. An empty or missing value on either side is never equal: a webhook without a
 * configured secret must be rejected, not accepted.
 */
import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();

export function safeEqual(
  provided: string | undefined | null,
  expected: string | undefined | null,
): boolean {
  if (!provided || !expected) return false;
  return timingSafeEqual(digest(provided), digest(expected));
}
