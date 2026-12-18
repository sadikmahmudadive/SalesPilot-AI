import { describe, expect, it } from "vitest";

import type { ActivityOverview, Overview } from "./overview";
import { isEmptyWorkspace } from "./setup-status-model";

const zeroOverview = (): Overview => ({
  customers: { ok: true, value: 0 },
  leads: { ok: true, value: 0 },
  products: { ok: true, value: 0 },
  lowStock: { ok: true, value: 0 },
  ordersToday: { ok: true, value: 0 },
  revenueMonthMinor: { ok: true, value: 0 },
});

const zeroActivity = (): ActivityOverview => ({
  conversations: { ok: true, value: 0 },
  voiceCalls: { ok: true, value: 0 },
});

describe("isEmptyWorkspace", () => {
  it("returns true when all core workspace counts are zero", () => {
    expect(isEmptyWorkspace(zeroOverview(), zeroActivity())).toBe(true);
  });

  it("returns false when at least one product exists", () => {
    const ov = zeroOverview();
    ov.products = { ok: true, value: 1 };
    expect(isEmptyWorkspace(ov, zeroActivity())).toBe(false);
  });

  it("returns false when at least one customer exists", () => {
    const ov = zeroOverview();
    ov.customers = { ok: true, value: 2 };
    expect(isEmptyWorkspace(ov, zeroActivity())).toBe(false);
  });

  it("returns false when at least one conversation or voice call exists", () => {
    const act = zeroActivity();
    act.conversations = { ok: true, value: 1 };
    expect(isEmptyWorkspace(zeroOverview(), act)).toBe(false);
  });
});
