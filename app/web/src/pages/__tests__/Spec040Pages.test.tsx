// SPEC-040 US-001, US-002, US-003, US-005: attributes on the Configuration page, on item panels and in lists.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttributesForm } from "@/components/AttributesForm";
import type { AttributeDefinition, ItemAttributes, VisibleAttribute } from "@/lib/api/attributes";
import { metadataFixture } from "@/test/metadataFixture";
import { renderWithSession, stubJson } from "@/test/renderWithSession";
import { ConfigurationPage } from "../ConfigurationPage";
import { ModulePage } from "../ModulePage";

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));

afterEach(() => vi.unstubAllGlobals());

const urls = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.map((c) => String(c[0]));

function visible(p: Partial<VisibleAttribute>): VisibleAttribute {
  return { key: "a", label: "A", kind: "TEXT", options: [], helpText: null, required: false, order: 1, access: "EDIT", value: null, ...p };
}

function definition(p: Partial<AttributeDefinition>): AttributeDefinition {
  return {
    id: `id-${p.key ?? "a"}`,
    feature: "PROCEDURE",
    key: "a",
    label: "A",
    kind: "TEXT",
    options: [],
    helpText: null,
    required: false,
    order: 1,
    access: { MANAGER: "EDIT", SUPERVISOR: "EDIT", EXPERT: "READ", OPERATOR: "READ" },
    source: "ORG",
    archivedAt: null,
    ...p,
  };
}

describe("Configuration: attributes and their access (US-001, US-005 AC-2)", () => {
  it("lists a feature's attributes with their access, archived ones marked", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        stubJson({
          "/api/v1/org-metadata": metadataFixture(),
          "/api/v1/org-admin/attributes": [
            definition({ key: "document_number", label: "Document number", required: true, source: "PACK" }),
            definition({ key: "cost", label: "Cost", order: 2, access: { MANAGER: "EDIT", SUPERVISOR: "READ", EXPERT: "HIDDEN", OPERATOR: "HIDDEN" } }),
            definition({ key: "old", label: "Old", order: 3, archivedAt: "2026-11-01T00:00:00Z" }),
            definition({ key: "lockout", label: "Lockout", feature: "ROUTINE" }),
          ],
        }),
      ),
    );
    renderWithSession(<ConfigurationPage />, ["ORG_ADMIN"]);
    const table = await screen.findByRole("table", { name: "Attributes" });
    expect(within(table).getByText("Document number")).toBeInTheDocument();
    expect(within(table).getByText("Mgr Edit, Sup Read, Exp Hidden, Op Hidden")).toBeInTheDocument();
    expect(within(table).getByText("From pack")).toBeInTheDocument();
    expect(within(table).getByText("Archived")).toBeInTheDocument();
    expect(within(table).queryByText("Lockout")).not.toBeInTheDocument();
    // The feature picker uses the six features only.
    const picker = screen.getByRole("combobox", { name: "Feature" });
    expect(within(picker).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Procedures",
      "Routines",
      "Inspections",
      "Activities",
      "Audits",
      "Breakdown analyses",
    ]);
  });

  it("adds an attribute with the default access, the Org Admin row fixed, and sends the matrix", async () => {
    const posts: unknown[] = [];
    const fn = vi.fn(async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u === "/api/v1/org-admin/attributes" && init?.method === "POST") {
        posts.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify(definition({ key: "work_order_number" })), { status: 201 });
      }
      if (u.startsWith("/api/v1/org-admin/attributes")) return new Response(JSON.stringify([]));
      if (u.startsWith("/api/v1/org-metadata")) return new Response(JSON.stringify(metadataFixture()));
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fn);
    renderWithSession(<ConfigurationPage />, ["ORG_ADMIN"]);
    fireEvent.change(await screen.findByRole("combobox", { name: "Feature" }), { target: { value: "TASK" } });
    fireEvent.click(await screen.findByRole("button", { name: "Add attribute" }));
    const dialog = await screen.findByRole("dialog");

    // US-001 AC-2: defaults. US-001 AC-3: the Org Admin has no choice to make.
    expect(within(dialog).getByText("The Org Admin can always see and change every attribute.")).toBeInTheDocument();
    const radios = (role: string) => within(within(dialog).getByRole("radiogroup", { name: role })).getAllByRole("radio") as HTMLInputElement[];
    const checked = (role: string) => radios(role).find((r) => r.checked)?.value;
    expect(checked("Manager")).toBe("EDIT");
    expect(checked("Supervisor")).toBe("EDIT");
    expect(checked("Expert")).toBe("READ");
    expect(checked("Operator")).toBe("READ");
    expect(within(dialog).queryByRole("radiogroup", { name: "Org Admin" })).not.toBeInTheDocument();

    fireEvent.change(within(dialog).getByRole("textbox", { name: /Label/ }), { target: { value: "Work order number" } });
    fireEvent.click(radios("Operator").find((r) => r.value === "EDIT") as HTMLInputElement);
    fireEvent.click(radios("Expert").find((r) => r.value === "HIDDEN") as HTMLInputElement);
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Required before submit or publish" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add attribute" }));

    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toEqual({
      feature: "TASK",
      key: "work_order_number",
      label: "Work order number",
      kind: "TEXT",
      options: [],
      helpText: null,
      required: true,
      access: { MANAGER: "EDIT", SUPERVISOR: "EDIT", EXPERT: "HIDDEN", OPERATOR: "EDIT" },
    });
  });
});

describe("AttributesForm (US-002, US-003)", () => {
  const data: ItemAttributes = {
    feature: "TASK",
    contentId: "t1",
    attributes: [
      visible({ key: "work_order_number", label: "Work order number", required: true, order: 1 }),
      visible({ key: "downtime_minutes", label: "Downtime minutes", kind: "NUMBER", order: 2, value: 5 }),
      visible({ key: "cost_center", label: "Cost center", access: "READ", order: 3, value: "CC-12" }),
      visible({ key: "audited", label: "Audited", kind: "BOOLEAN", access: "READ", order: 4, value: null }),
    ],
    missingRequired: ["work_order_number"],
  };

  it("shows Read attributes as text with no input, and marks required ones", () => {
    renderWithSession(<AttributesForm data={data} onSave={async () => undefined} />, ["SUPERVISOR"]);
    expect(screen.getByText("CC-12")).toBeInTheDocument();
    expect(screen.getByText("Not set")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("CC-12")).not.toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getByRole("textbox", { name: /Work order number/ })).toBeRequired();
  });

  it("lists the missing required attributes by label (US-003 AC-3)", () => {
    renderWithSession(<AttributesForm data={data} onSave={async () => undefined} />, ["SUPERVISOR"]);
    expect(screen.getByText("Required before submit or publish: Work order number.")).toBeInTheDocument();
  });

  it("sends only the editable values that changed, a number as a number (US-002 AC-5)", async () => {
    const onSave = vi.fn(async () => undefined);
    renderWithSession(<AttributesForm data={data} onSave={onSave} />, ["SUPERVISOR"]);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Save attributes" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ downtime_minutes: 12 }));
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("has no Save button when nothing is editable", () => {
    const readOnly: ItemAttributes = { ...data, attributes: data.attributes.map((a) => ({ ...a, access: "READ" as const })), missingRequired: [] };
    renderWithSession(<AttributesForm data={readOnly} onSave={async () => undefined} />, ["EXPERT"]);
    expect(screen.queryByRole("button", { name: "Save attributes" })).not.toBeInTheDocument();
  });
});

describe("Work lists (US-003 AC-4) and the Audits page", () => {
  const TASKS = {
    data: [
      { id: "t1", title: "Fix pump", description: null, status: "COMPLETE", assignedToName: "Ana", dueDate: null, assetFullPath: null, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z" },
      { id: "t2", title: "Grease line", description: null, status: "OPEN", assignedToName: null, dueDate: null, assetFullPath: null, createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z" },
    ],
    nextCursor: null,
  };

  it("flags the items that miss required attributes", async () => {
    const fn = vi.fn(
      stubJson({
        "/api/v1/org-metadata": metadataFixture(),
        "/api/v1/activities": TASKS,
        "/api/v1/attributes/TASK/missing": { items: { t1: ["work_order_number"] } },
      }),
    );
    vi.stubGlobal("fetch", fn);
    renderWithSession(<ModulePage slug="activities" />, ["MANAGER"]);
    expect(await screen.findByText("Missing required attributes")).toBeInTheDocument();
    const row = screen.getByText("Fix pump").closest("tr") as HTMLElement;
    expect(within(row).getByText("Missing required attributes")).toBeInTheDocument();
    const other = screen.getByText("Grease line").closest("tr") as HTMLElement;
    expect(within(other).queryByText("Missing required attributes")).not.toBeInTheDocument();
    const calls = fn.mock.calls as unknown as [string, RequestInit | undefined][];
    const call = calls.find((c) => String(c[0]) === "/api/v1/attributes/TASK/missing");
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ ids: ["t1", "t2"] });
  });

  // PR 1576 review: past 100 rows the badge used to cover only an arbitrary 100. Now every row is asked
  // about, 100 ids per call.
  it("flags rows past the first 100, asking in chunks the API accepts", async () => {
    const many = Array.from({ length: 150 }, (_, i) => ({ ...TASKS.data[1], id: `t${i + 1}`, title: `Task ${i + 1}` }));
    const base = stubJson({ "/api/v1/org-metadata": metadataFixture(), "/api/v1/activities": { data: many, nextCursor: null } });
    const fn = vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url) === "/api/v1/attributes/TASK/missing") {
        const { ids } = JSON.parse(String(init?.body)) as { ids: string[] };
        // Every task but the last misses nothing; the last one misses a required attribute.
        return new Response(JSON.stringify({ items: ids.includes("t150") ? { t150: ["work_order_number"] } : {} }));
      }
      return base(url);
    });
    vi.stubGlobal("fetch", fn);
    renderWithSession(<ModulePage slug="activities" />, ["MANAGER"]);
    const last = (await screen.findByText("Task 150")).closest("tr") as HTMLElement;
    expect(await within(last).findByText("Missing required attributes")).toBeInTheDocument();
    const calls = (fn.mock.calls as unknown as [string, RequestInit | undefined][]).filter((c) => String(c[0]) === "/api/v1/attributes/TASK/missing");
    expect(calls.map((c) => (JSON.parse(String(c[1]?.body)) as { ids: string[] }).ids.length)).toEqual([100, 50]);
  });

  it("lists audits from GET /audits and opens one with its attributes", async () => {
    const fn = vi.fn(
      stubJson({
        "/api/v1/org-metadata": metadataFixture(),
        "/api/v1/audits": {
          total: 1,
          page: 1,
          limit: 50,
          data: [{ id: "a1", title: "Line 3 safety audit", status: "COMPLETED", createdAt: "2026-11-02T10:00:00Z", updatedAt: "2026-11-03T10:00:00Z" }],
        },
        "/api/v1/attributes/AUDIT/missing": { items: {} },
        "/api/v1/attributes/AUDIT/a1": {
          feature: "AUDIT",
          contentId: "a1",
          attributes: [visible({ key: "audit_scope", label: "Audit scope", kind: "CHOICE", options: ["Safety", "Quality"], value: "Safety" })],
          missingRequired: [],
        },
      }),
    );
    vi.stubGlobal("fetch", fn);
    renderWithSession(<ModulePage slug="audits" />, ["ORG_ADMIN"]);
    expect(await screen.findByRole("heading", { name: "Audits" })).toBeInTheDocument();
    fireEvent.click(await screen.findByText("Line 3 safety audit"));
    expect(await screen.findByRole("combobox", { name: /Audit scope/ })).toHaveValue("Safety");
    expect(urls(fn)).toContain("/api/v1/audits?page=1&limit=50");
  });

  it("asks for no list and no attributes when the module is turned off (SPEC-039 US-001 AC-3)", async () => {
    const fn = vi.fn(stubJson({ "/api/v1/org-metadata": metadataFixture({ AUDIT: { enabled: false } }) }));
    vi.stubGlobal("fetch", fn);
    renderWithSession(<ModulePage slug="audits" />, ["ORG_ADMIN"]);
    expect(await screen.findByText("Audits is turned off for your organisation.")).toBeInTheDocument();
    expect(urls(fn).filter((u) => u.includes("/audits") || u.includes("/attributes"))).toEqual([]);
  });
});
