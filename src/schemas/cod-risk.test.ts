import { describe, expect, it } from "vitest";

import { classifyCodRisk, formatCodRiskBadge, toLocalBdPhone, type CodRiskSummary } from "./cod-risk";

describe("cod-risk helpers", () => {
  it("classifies high, medium, low, and unknown risk levels", () => {
    expect(classifyCodRisk(0, 0)).toEqual({
      totalParcels: 0,
      successRatePct: null,
      level: "unknown",
    });

    expect(classifyCodRisk(12, 2)).toEqual({
      totalParcels: 14,
      successRatePct: 86,
      level: "medium",
    });

    expect(classifyCodRisk(4, 3)).toEqual({
      totalParcels: 7,
      successRatePct: 57,
      level: "high",
    });

    expect(classifyCodRisk(10, 0)).toEqual({
      totalParcels: 10,
      successRatePct: 100,
      level: "low",
    });
  });

  it("formats the exact risk badge string", () => {
    const risk: CodRiskSummary = {
      phoneE164: "+8801711000101",
      totalParcels: 14,
      deliveredParcels: 12,
      returnedParcels: 2,
      successRatePct: 86,
      level: "medium",
      sources: [{ provider: "steadfast", delivered: 12, returned: 2, total: 14 }],
      checkedAt: "2026-12-20T14:00:00.000Z",
    };
    expect(formatCodRiskBadge(risk)).toBe("Delivered 12/14 · Returned 2");
    expect(formatCodRiskBadge({ ...risk, totalParcels: 0, deliveredParcels: 0, returnedParcels: 0 })).toBe(
      "No courier history",
    );
  });

  it("converts +880 numbers to local BD 01... format", () => {
    expect(toLocalBdPhone("+8801711000101")).toBe("01711000101");
    expect(toLocalBdPhone("+14155551234")).toBe("14155551234");
  });
});
