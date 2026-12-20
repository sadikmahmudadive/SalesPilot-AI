import "server-only";

import { NotFoundError } from "@/lib/errors";
import { fetchOutboundJson } from "@/lib/api/outbound-http";
import { adminDb } from "@/lib/firebase/admin";
import { logger } from "@/lib/logger";
import { assertEntityId, assertOrgCtx } from "@/lib/org-context";
import { unsealSecret } from "@/lib/security/secret-box";
import { listCourierAccounts } from "@/repositories/couriers";
import { ORDERS, orderRepo } from "@/repositories/orders";
import {
  classifyCodRisk,
  toLocalBdPhone,
  type CodRiskSummary,
  type CourierHistorySource,
} from "@/schemas/cod-risk";
import type { CourierAccount } from "@/schemas/courier";
import { getPathaoToken } from "@/services/couriers/adapters/pathao";
import type { OrderCtx } from "@/services/orders/settings";

const EXTERNAL_TIMEOUT_MS = 4000;

function nonNegInt(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.trunc(value);
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    return Number.parseInt(value.trim(), 10);
  }
  return 0;
}

async function checkLocalHistory(
  organizationId: string,
  phoneE164: string,
  excludeOrderId?: string,
): Promise<CourierHistorySource | null> {
  const page = await orderRepo.list(organizationId, {
    where: [["customerSnapshot.phoneE164", "==", phoneE164]],
    orderBy: ["createdAt", "desc"],
    limit: 50,
  });

  let delivered = 0;
  let returned = 0;
  for (const order of page.items) {
    if (excludeOrderId && order.id === excludeOrderId) continue;
    if (order.status === "delivered") delivered += 1;
    else if (order.status === "returned") returned += 1;
  }

  const total = delivered + returned;
  if (total === 0) return null;
  return { provider: "local", delivered, returned, total };
}

async function checkSteadfastHistory(
  account: CourierAccount,
  localPhone: string,
): Promise<CourierHistorySource | null> {
  try {
    const creds = JSON.parse(unsealSecret(account.credentials)) as Record<string, unknown>;
    const apiKey = typeof creds.apiKey === "string" ? creds.apiKey.trim() : "";
    const secretKey = typeof creds.secretKey === "string" ? creds.secretKey.trim() : "";
    if (!apiKey || !secretKey) return null;

    const customBase = account.publicConfig?.baseUrl;
    const baseUrl =
      typeof customBase === "string" && customBase.trim().length > 0
        ? customBase.trim().replace(/\/+$/, "")
        : "https://portal.packzy.com/api/v1";

    const res = await fetchOutboundJson<Record<string, unknown>>(
      `${baseUrl}/fraud_check/${encodeURIComponent(localPhone)}`,
      {
        method: "GET",
        headers: { "Api-Key": apiKey, "Secret-Key": secretKey },
        timeoutMs: EXTERNAL_TIMEOUT_MS,
      },
    );

    const delivered = nonNegInt(res.total_delivered ?? res.delivered);
    const returned = nonNegInt(res.total_cancelled ?? res.total_returned ?? res.cancelled);
    const total = Math.max(delivered + returned, nonNegInt(res.total_parcels ?? res.total));
    if (total === 0) return null;
    return { provider: "steadfast", delivered, returned, total };
  } catch (err) {
    logger.warn("cod_risk_steadfast_failed", {
      accountId: account.id,
      error: err instanceof Error ? err.message : "unknown",
    });
    return null;
  }
}

async function checkPathaoHistory(
  account: CourierAccount,
  localPhone: string,
): Promise<CourierHistorySource | null> {
  try {
    const token = await getPathaoToken(account);
    const customBase = account.publicConfig?.baseUrl;
    const baseUrl =
      typeof customBase === "string" && customBase.trim().length > 0
        ? customBase.trim().replace(/\/+$/, "")
        : account.mode === "live"
          ? "https://api-hermes.pathao.com"
          : "https://courier-api-sandbox.pathao.com";

    const res = await fetchOutboundJson<{
      data?: { customer?: { total_delivery?: unknown; successful_delivery?: unknown } };
    }>(`${baseUrl}/aladdin/api/v1/user/success`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ phone: localPhone }),
      timeoutMs: EXTERNAL_TIMEOUT_MS,
    });

    const customer = res.data?.customer;
    if (!customer) return null;
    const total = nonNegInt(customer.total_delivery);
    const delivered = Math.min(total, nonNegInt(customer.successful_delivery));
    const returned = Math.max(0, total - delivered);
    if (total === 0) return null;
    return { provider: "pathao", delivered, returned, total };
  } catch (err) {
    logger.warn("cod_risk_pathao_failed", {
      accountId: account.id,
      error: err instanceof Error ? err.message : "unknown",
    });
    return null;
  }
}

/**
 * Checks a customer's phone number against local workspace order history plus any enabled
 * Steadfast / Pathao courier accounts. External failures degrade gracefully.
 */
export async function checkPhoneCodRisk(
  organizationId: string,
  phoneE164: string,
  options?: { excludeOrderId?: string; skipExternal?: boolean },
): Promise<CodRiskSummary> {
  const localPhone = toLocalBdPhone(phoneE164);
  const accounts = options?.skipExternal ? [] : await listCourierAccounts(organizationId);
  const steadfast = accounts.find((a) => a.enabled && a.provider === "steadfast");
  const pathao = accounts.find((a) => a.enabled && a.provider === "pathao");

  const [localSrc, steadfastSrc, pathaoSrc] = await Promise.all([
    checkLocalHistory(organizationId, phoneE164, options?.excludeOrderId),
    steadfast ? checkSteadfastHistory(steadfast, localPhone) : Promise.resolve(null),
    pathao ? checkPathaoHistory(pathao, localPhone) : Promise.resolve(null),
  ]);

  const sources = [steadfastSrc, pathaoSrc, localSrc].filter(
    (s): s is CourierHistorySource => s !== null,
  );

  const deliveredParcels = sources.reduce((sum, s) => sum + s.delivered, 0);
  const returnedParcels = sources.reduce((sum, s) => sum + s.returned, 0);
  const classified = classifyCodRisk(deliveredParcels, returnedParcels);

  return {
    phoneE164,
    totalParcels: classified.totalParcels,
    deliveredParcels,
    returnedParcels,
    successRatePct: classified.successRatePct,
    level: classified.level,
    sources,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Computes and persists the COD risk summary onto an order document.
 */
export async function checkOrderCodRisk(ctx: OrderCtx, orderId: string): Promise<CodRiskSummary> {
  assertOrgCtx(ctx, "Orders");
  assertEntityId(orderId);

  const order = await orderRepo.get(ctx.organizationId, orderId);
  if (!order) throw new NotFoundError("Order not found");

  const phone = order.shippingAddress.phoneE164 || order.customerSnapshot.phoneE164;
  const risk = await checkPhoneCodRisk(ctx.organizationId, phone, { excludeOrderId: order.id });

  await adminDb()
    .collection(ORDERS)
    .doc(order.id)
    .update({
      codRisk: risk,
      updatedAt: new Date().toISOString(),
    });

  return risk;
}
