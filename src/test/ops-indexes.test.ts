/**
 * Indexes for the operational lists (audit log, automation runs, voice calls, provider accounts):
 * each query in the code that filters by organization and sorts must have its index in
 * firestore.indexes.json, or it fails on a real Firestore (the emulator does not enforce them).
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

interface Index {
  collectionGroup: string;
  fields: Array<{ fieldPath: string; order?: string }>;
}
const file = JSON.parse(readFileSync("firestore.indexes.json", "utf8")) as { indexes: Index[] };
/** A trailing `__name__` field is implicit in Firestore, so it is ignored when comparing. */
const has = (group: string, fields: Array<[string, string]>) =>
  file.indexes.some((i) => {
    const own = i.fields.filter((f) => f.fieldPath !== "__name__");
    return (
      i.collectionGroup === group &&
      own.length === fields.length &&
      own.every((f, n) => f.fieldPath === fields[n]![0] && f.order === fields[n]![1])
    );
  });
const A = "ASCENDING";
const D = "DESCENDING";

describe("operational list indexes", () => {
  it.each([
    [
      "auditLogs",
      [
        ["organizationId", A],
        ["createdAt", D],
      ],
    ],
    [
      "automationRuns",
      [
        ["organizationId", A],
        ["createdAt", D],
      ],
    ],
    [
      "automationRuns",
      [
        ["organizationId", A],
        ["ruleId", A],
        ["createdAt", D],
      ],
    ],
    [
      "automationRuns",
      [
        ["organizationId", A],
        ["status", A],
        ["createdAt", D],
      ],
    ],
    [
      "automationRuns",
      [
        ["organizationId", A],
        ["ruleId", A],
        ["status", A],
        ["createdAt", D],
      ],
    ],
    [
      "voiceCalls",
      [
        ["organizationId", A],
        ["createdAt", D],
      ],
    ],
    [
      "voiceCalls",
      [
        ["organizationId", A],
        ["direction", A],
        ["createdAt", D],
      ],
    ],
    [
      "voiceCalls",
      [
        ["organizationId", A],
        ["status", A],
        ["createdAt", D],
      ],
    ],
    [
      "voiceCalls",
      [
        ["organizationId", A],
        ["customerId", A],
        ["createdAt", D],
      ],
    ],
    [
      "voiceCalls",
      [
        ["organizationId", A],
        ["orderId", A],
        ["createdAt", D],
      ],
    ],
    [
      "voiceAccounts",
      [
        ["organizationId", A],
        ["createdAt", A],
      ],
    ],
    [
      "courierAccounts",
      [
        ["organizationId", A],
        ["createdAt", A],
      ],
    ],
    [
      "gatewayAccounts",
      [
        ["organizationId", A],
        ["createdAt", A],
      ],
    ],
  ] as Array<[string, Array<[string, string]>]>)("%s %j", (group, fields) => {
    expect(has(group, fields)).toBe(true);
  });
});
