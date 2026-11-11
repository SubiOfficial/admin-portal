// SPEC-040 FR-ATTR-003, FR-ATTR-010, US-002 AC-5: the attribute helpers, value payloads and messages.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ACCESS,
  FEATURE_KEYS,
  accessSummary,
  attributeErrorMessage,
  featureForModule,
  type VisibleAttribute,
} from "@/lib/api/attributes";
import { ApiError } from "@/lib/api/client";
import { ATTRIBUTE_KEY_RE, displayValue, isRealDate, keyFromLabel, parseOptions, toDraft, toPayload } from "@/lib/attributeValues";
import { MODULE_KEYS } from "@/lib/modules";

function attr(p: Partial<VisibleAttribute>): VisibleAttribute {
  return { key: "a", label: "A", kind: "TEXT", options: [], helpText: null, required: false, order: 1, access: "EDIT", value: null, ...p };
}

describe("features and access (FR-ATTR-002, FR-ATTR-010)", () => {
  it("has the six features, each a module key, and no attributes on the others", () => {
    expect([...FEATURE_KEYS]).toEqual(["PROCEDURE", "ROUTINE", "INSPECTION", "TASK", "AUDIT", "BDA"]);
    expect(MODULE_KEYS.filter((k) => featureForModule(k) !== null)).toEqual(["PROCEDURE", "ROUTINE", "INSPECTION", "TASK", "BDA", "AUDIT"]);
    expect(featureForModule("GUIDE")).toBeNull();
  });

  it("defaults a new attribute to Manager and Supervisor Edit, Expert and Operator Read (US-001 AC-2)", () => {
    expect(DEFAULT_ACCESS).toEqual({ MANAGER: "EDIT", SUPERVISOR: "EDIT", EXPERT: "READ", OPERATOR: "READ" });
    expect(accessSummary({ MANAGER: "EDIT", SUPERVISOR: "EDIT", EXPERT: "READ", OPERATOR: "HIDDEN" })).toBe(
      "Mgr Edit, Sup Edit, Exp Read, Op Hidden",
    );
  });
});

describe("attributeErrorMessage", () => {
  const codes = [
    "UNKNOWN_FEATURE",
    "CONTENT_NOT_FOUND",
    "ATTRIBUTE_NOT_EDITABLE",
    "UNKNOWN_ATTRIBUTE",
    "INVALID_ATTRIBUTE_VALUE",
    "ATTRIBUTE_KEY_EXISTS",
    "ATTRIBUTE_LIMIT_REACHED",
    "ATTRIBUTE_KEY_IMMUTABLE",
    "ATTRIBUTE_KIND_IMMUTABLE",
    "ATTRIBUTE_NOT_FOUND",
    "INVALID_ACCESS",
    "INVALID_OPTIONS",
    "REQUIRED_ATTRIBUTES_MISSING",
    "PLATFORM_ROLE_NO_TENANT_DATA",
  ];

  it("says every SPEC-040 code in its own words, with no em dash", () => {
    const fallback = "Fallback.";
    const messages = codes.map((c) => attributeErrorMessage(new ApiError(400, c, "x"), fallback));
    for (const m of messages) {
      expect(m).not.toBe(fallback);
      expect(m).not.toBe("Check the details and try again.");
      expect(m).not.toContain("—");
    }
    expect(new Set(messages).size).toBe(codes.length);
  });

  it("names the attribute an error is about, by its label", () => {
    const err = new ApiError(403, "ATTRIBUTE_NOT_EDITABLE", "x", "cost_center");
    expect(attributeErrorMessage(err, "F", (k) => (k === "cost_center" ? "Cost center" : k))).toBe("Your role cannot change Cost center.");
    expect(attributeErrorMessage(new ApiError(403, null, "x"))).toBe("Your role cannot make this change.");
    expect(attributeErrorMessage(new Error("x"), "Fallback.")).toBe("Fallback.");
  });
});

describe("attribute values (FR-ATTR-003, US-002 AC-5)", () => {
  const attrs = [
    attr({ key: "note", kind: "TEXT", value: "old" }),
    attr({ key: "qty", kind: "NUMBER", required: true }),
    attr({ key: "due", kind: "DATE" }),
    attr({ key: "zone", kind: "CHOICE", options: ["A", "B"], value: "A" }),
    attr({ key: "ok", kind: "BOOLEAN" }),
    attr({ key: "cost", kind: "NUMBER", access: "READ", value: 10 }),
  ];

  it("sends only changed editable values: numbers as numbers, empty as null, yes or no as booleans", () => {
    const draft = { ...toDraft(attrs), note: "  ", qty: "12.5", ok: true, cost: "99" };
    const r = toPayload(attrs, draft);
    expect(r.errors).toEqual({});
    expect(r.values).toEqual({ note: null, qty: 12.5, ok: true });
  });

  it("does not block a draft on a required attribute, and names wrong values (US-003 AC-1)", () => {
    expect(toPayload(attrs, toDraft(attrs))).toEqual({ values: {}, errors: {} });
    const r = toPayload(attrs, { ...toDraft(attrs), note: "x".repeat(501), qty: "abc", due: "2026-02-30", zone: "C" });
    expect(Object.keys(r.errors).sort()).toEqual(["due", "note", "qty", "zone"]);
    expect(r.errors.qty).toBe("Enter a number.");
  });

  it("starts a form from stored values", () => {
    expect(toDraft(attrs)).toEqual({ note: "old", qty: "", due: "", zone: "A", ok: false, cost: "10" });
  });

  it("has helpers for dates, keys, options and display", () => {
    expect(isRealDate("2024-02-29")).toBe(true);
    expect(isRealDate("2023-02-29")).toBe(false);
    expect(keyFromLabel("Allergen class (EU)")).toBe("allergen_class_eu");
    expect(ATTRIBUTE_KEY_RE.test("work_order_number")).toBe(true);
    expect(ATTRIBUTE_KEY_RE.test("Work")).toBe(false);
    expect(parseOptions("A\n\n B \nA\r\nC")).toEqual(["A", "B", "C"]);
    expect(displayValue("BOOLEAN", false)).toBe("No");
    expect(displayValue("TEXT", null)).toBe("Not set");
    expect(displayValue("DATE", "2027-01-31")).toBe("31 Jan 2027");
  });
});
