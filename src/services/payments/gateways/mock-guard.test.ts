/** Mock providers are refused wherever mock integrations are not allowed (production builds). */
import { beforeEach, describe, expect, it, vi } from "vitest";

const allowed = { value: true };
vi.mock("@/config/env", async (orig) => ({
  ...(await orig<typeof import("@/config/env")>()),
  mockIntegrationsAllowed: () => allowed.value,
}));

import { IntegrationNotConfiguredError } from "@/lib/errors";
import { getCourierAdapter } from "@/services/couriers/registry";
import { getVoiceAdapter } from "@/services/voice/registry";

import { getPaymentGateway } from "./registry";

describe("mock provider guard", () => {
  beforeEach(() => {
    allowed.value = true;
  });

  it("serves the mock providers where allowed", () => {
    expect(getPaymentGateway("mock").id).toBe("mock");
    expect(getCourierAdapter("mock")).toBeDefined();
    expect(getVoiceAdapter("mock")).toBeDefined();
  });

  it("refuses them where not allowed, and leaves the real providers alone", () => {
    allowed.value = false;
    expect(() => getPaymentGateway("mock")).toThrow(IntegrationNotConfiguredError);
    expect(() => getCourierAdapter("mock")).toThrow(IntegrationNotConfiguredError);
    expect(() => getVoiceAdapter("mock")).toThrow(IntegrationNotConfiguredError);
    expect(getPaymentGateway("sslcommerz").id).toBe("sslcommerz");
    expect(getCourierAdapter("steadfast")).toBeDefined();
  });
});
