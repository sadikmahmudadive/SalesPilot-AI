/**
 * Every courier webhook fails closed: without a configured secret nothing is accepted, whatever
 * the request carries.
 */
import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { mockCourierAdapter } from "./mock";
import { pathaoAdapter } from "./pathao";
import { redxAdapter } from "./redx";
import { steadfastAdapter } from "./steadfast";

const adapters = {
  mock: mockCourierAdapter,
  pathao: pathaoAdapter,
  redx: redxAdapter,
  steadfast: steadfastAdapter,
};

describe("courier webhook authentication", () => {
  it.each(Object.entries(adapters))(
    "%s rejects every call when no secret is configured",
    (_name, adapter) => {
      expect(adapter.verifyWebhook({}, "{}", undefined)).toBe(false);
      expect(adapter.verifyWebhook({}, "{}", "")).toBe(false);
      expect(
        adapter.verifyWebhook(
          { authorization: "Bearer anything", "x-webhook-secret": "anything" },
          "{}",
          undefined,
        ),
      ).toBe(false);
    },
  );

  it.each(Object.entries(adapters))(
    "%s rejects a missing or wrong credential",
    (_name, adapter) => {
      expect(adapter.verifyWebhook({}, "{}", "s3cret")).toBe(false);
      expect(adapter.verifyWebhook({ "x-webhook-secret": "wrong" }, "{}", "s3cret")).toBe(false);
    },
  );

  it("accepts the right credential", () => {
    expect(redxAdapter.verifyWebhook({ authorization: "Bearer s3cret" }, "{}", "s3cret")).toBe(
      true,
    );
    expect(steadfastAdapter.verifyWebhook({ "x-webhook-secret": "s3cret" }, "{}", "s3cret")).toBe(
      true,
    );
    const body = '{"a":1}';
    const sig = createHmac("sha256", "s3cret").update(body).digest("hex");
    expect(
      pathaoAdapter.verifyWebhook({ "x-pathao-signature": sig.toUpperCase() }, body, "s3cret"),
    ).toBe(true);
  });
});
