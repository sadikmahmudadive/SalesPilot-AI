import { z } from "zod";

export const COD_RISK_LEVELS = ["low", "medium", "high", "unknown"] as const;
export type CodRiskLevel = (typeof COD_RISK_LEVELS)[number];

export const COURIER_HISTORY_PROVIDERS = ["steadfast", "pathao", "redx", "local"] as const;
export type CourierHistoryProvider = (typeof COURIER_HISTORY_PROVIDERS)[number];

export const courierHistorySourceSchema = z.object({
  provider: z.enum(COURIER_HISTORY_PROVIDERS),
  delivered: z.number().int().min(0),
  returned: z.number().int().min(0),
  total: z.number().int().min(0),
});
export type CourierHistorySource = z.infer<typeof courierHistorySourceSchema>;

export const codRiskSummarySchema = z.object({
  phoneE164: z.string(),
  totalParcels: z.number().int().min(0),
  deliveredParcels: z.number().int().min(0),
  returnedParcels: z.number().int().min(0),
  successRatePct: z.number().min(0).max(100).nullable(),
  level: z.enum(COD_RISK_LEVELS),
  sources: z.array(courierHistorySourceSchema),
  checkedAt: z.string().datetime(),
});
export type CodRiskSummary = z.infer<typeof codRiskSummarySchema>;

/** Classifies COD return risk from cumulative delivered and returned parcel counts. */
export function classifyCodRisk(
  deliveredParcels: number,
  returnedParcels: number,
): { totalParcels: number; successRatePct: number | null; level: CodRiskLevel } {
  const delivered = Math.max(0, Math.trunc(deliveredParcels));
  const returned = Math.max(0, Math.trunc(returnedParcels));
  const totalParcels = delivered + returned;
  if (totalParcels === 0) {
    return { totalParcels: 0, successRatePct: null, level: "unknown" };
  }
  const successRatePct = Math.round((delivered / totalParcels) * 100);
  if ((returned >= 2 && successRatePct < 75) || successRatePct < 60) {
    return { totalParcels, successRatePct, level: "high" };
  }
  if (returned >= 1 && successRatePct < 90) {
    return { totalParcels, successRatePct, level: "medium" };
  }
  return { totalParcels, successRatePct, level: "low" };
}

/** Formats the concise badge label shown on orders: e.g. `"Delivered 12/14 · Returned 2"`. */
export function formatCodRiskBadge(risk: CodRiskSummary): string {
  if (risk.totalParcels === 0) return "No courier history";
  return `Delivered ${risk.deliveredParcels}/${risk.totalParcels} · Returned ${risk.returnedParcels}`;
}

/** Converts `+8801XXXXXXXXX` to local `01XXXXXXXXX` for BD courier fraud-check APIs. */
export function toLocalBdPhone(phoneE164: string): string {
  if (phoneE164.startsWith("+880") && phoneE164.length >= 13) {
    return `0${phoneE164.slice(4)}`;
  }
  return phoneE164.replace(/^\+/, "");
}
