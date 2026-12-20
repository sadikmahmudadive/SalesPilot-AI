import { describe, expect, it } from "vitest";

import { NAV_ITEMS } from "@/config/nav";
import { ROLES, ROLE_LABELS } from "@/lib/security/permissions";

import { navLabel, roleLabel, translate } from "./messages";

describe("i18n messages", () => {
  it("provides a Bangla translation for every dashboard nav item", () => {
    for (const item of NAV_ITEMS) {
      const bn = navLabel("bn", item.href, item.label);
      expect(bn).toBeTruthy();
      expect(bn).not.toBe(item.label);
    }
  });

  it("provides a Bangla translation for every role", () => {
    for (const role of ROLES) {
      const bn = roleLabel("bn", role, ROLE_LABELS[role]);
      expect(bn).toBeTruthy();
      expect(bn).not.toBe(ROLE_LABELS[role]);
    }
  });

  it("returns English and Bangla translations for setup checklist and KPIs", () => {
    expect(translate("en", "setup.demo.button")).toBe("Load demo data");
    expect(translate("bn", "setup.demo.button")).toBe("ডেমো ডেটা লোড করুন");
    expect(translate("en", "kpi.ordersToday")).toBe("Orders today");
    expect(translate("bn", "kpi.ordersToday")).toBe("আজকের অর্ডার");
  });
});
