// SPEC-040 FR-ATTR-003. Turning an attribute form's inputs into the values web-api stores, with the
// same rules the server applies, so most mistakes are caught before a request. The server still
// validates every write and decides access (FR-ATTR-011, FR-ATTR-012).
//
// Required attributes are NOT checked here: a save is a draft, and required attributes are enforced
// on submit or publish (US-003 AC-1). The form lists what is still missing instead.

import type { AttributeKind, AttributeValue, VisibleAttribute } from "@/lib/api/attributes";

/** What a form holds: text for every kind except yes/no. */
export type AttributeDraft = Record<string, string | boolean>;

export function toDraft(attributes: readonly VisibleAttribute[]): AttributeDraft {
  const draft: AttributeDraft = {};
  for (const a of attributes) {
    if (a.kind === "BOOLEAN") draft[a.key] = a.value === true;
    else draft[a.key] = a.value === null || a.value === undefined ? "" : String(a.value);
  }
  return draft;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isRealDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
}

export const MAX_TEXT_LENGTH = 500;

export interface PayloadResult {
  /** Only the editable attributes whose value changed. */
  values: Record<string, AttributeValue | null>;
  /** Attribute key to a sentence saying what is wrong. Empty when the payload may be sent. */
  errors: Record<string, string>;
}

function same(a: AttributeValue | null | undefined, b: AttributeValue | null): boolean {
  return (a ?? null) === b;
}

/**
 * US-002 AC-5: only attributes the caller can EDIT are sent, and only those that changed, so values
 * the caller cannot change are never part of the request. Empty clears (null), numbers travel as
 * numbers, yes/no as booleans.
 */
export function toPayload(attributes: readonly VisibleAttribute[], draft: AttributeDraft): PayloadResult {
  const values: Record<string, AttributeValue | null> = {};
  const errors: Record<string, string> = {};
  for (const a of attributes) {
    if (a.access !== "EDIT") continue;
    const raw = draft[a.key];
    let next: AttributeValue | null;
    if (a.kind === "BOOLEAN") {
      next = raw === true;
      // An unset yes/no that stays off is not a change.
      if (a.value === null && next === false) continue;
    } else {
      const text = typeof raw === "string" ? raw.trim() : "";
      if (text === "") next = null;
      else
        switch (a.kind) {
          case "NUMBER": {
            const n = Number(text);
            if (!Number.isFinite(n)) errors[a.key] = "Enter a number.";
            next = n;
            break;
          }
          case "DATE":
            if (!isRealDate(text)) errors[a.key] = "Enter a real date.";
            next = text;
            break;
          case "CHOICE":
            if (!a.options.includes(text)) errors[a.key] = "Select one of the options.";
            next = text;
            break;
          default:
            if (text.length > MAX_TEXT_LENGTH) errors[a.key] = `Use ${MAX_TEXT_LENGTH} characters or fewer.`;
            next = text;
        }
    }
    if (!same(a.value, next)) values[a.key] = next;
  }
  return { values, errors };
}

/** A display value for read-only attributes. */
export function displayValue(kind: AttributeKind, value: AttributeValue | null | undefined): string {
  if (value === undefined || value === null || value === "") return "Not set";
  if (kind === "BOOLEAN") return value === true ? "Yes" : "No";
  // A DATE is a picked calendar day ("2027-01-31"), not a moment: format it in UTC so a viewer west
  // of UTC does not see the day before.
  if (kind === "DATE" && typeof value === "string" && DATE_RE.test(value)) {
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${value}T00:00:00Z`),
    );
  }
  return String(value);
}

/** FR-ATTR-004: the key rule, for the Add attribute dialog. */
export const ATTRIBUTE_KEY_RE = /^[a-z][a-z0-9_]{1,39}$/;

/** A key from a label: "Allergen class" -> "allergen_class". */
export function keyFromLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^[^a-z]+/, "")
    .replace(/_+$/, "")
    .slice(0, 40);
}

/** The options Textarea: one per line, trimmed, blanks and repeats dropped. */
export function parseOptions(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const o = line.trim();
    if (o && !seen.has(o)) {
      seen.add(o);
      out.push(o);
    }
  }
  return out;
}
