import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlatformInsights, TenantSummary } from "@/lib/api/platform";
import type { OrgOverview, TrailPage } from "@/lib/api/orgAdmin";
import { renderWithSession, stubJson } from "@/test/renderWithSession";
import { ActivityTrailPage } from "../ActivityTrailPage";
import { MonitoringPage } from "../MonitoringPage";
import { PlatformPage } from "../PlatformPage";
import { TenantsTable } from "../TenantsPage";

// Router links render as plain anchors here; no router is needed to check the content.
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));

afterEach(() => vi.unstubAllGlobals());

const MONTHLY = [{ month: "2026-10", tasksCreated: 12, tasksCompleted: 9, proceduresPublished: 2 }];

const TENANT: TenantSummary = {
  orgId: "org-a",
  name: "Acme Pumps",
  industry: "Manufacturing",
  country: "US",
  subscription: { status: "TRIAL", trialEndsAt: "2026-11-08T00:00:00Z" },
  seats: { limit: 10, used: 9 },
  primaryContact: { id: "c1", name: "Jo Rivera", title: null, email: "jo@acme.example", phone: null, contactType: "PRIMARY", updatedAt: "2026-11-01T00:00:00Z" },
  contactCount: 1,
  activeUsers30d: 4,
  lastActivityAt: "2026-11-02T00:00:00Z",
  health: "ATTENTION",
  reasons: ["TRIAL_ENDING_SOON", "SEATS_NEARLY_FULL", "FEW_CONTACTS"],
};

const INSIGHTS: PlatformInsights = {
  generatedAt: "2026-11-03T00:00:00Z",
  tenants: { total: 7, trial: 2, active: 4, expired: 1 },
  seats: { limit: 70, used: 41 },
  users: { active: 38, activeLast30d: 25 },
  adoption: [
    { feature: "procedures", tenantsUsing: 6 },
    { feature: "ai", tenantsUsing: 2 },
  ],
  ai: { month: "2026-11", jobs: 31, estCostUsd: 4.5 },
  monthly: MONTHLY,
  attention: [TENANT],
};

const OVERVIEW: OrgOverview = {
  procedures: { draft: 3, pendingApproval: 2, published: 17, archived: 1, publishedLast30d: 4 },
  routines: { active: 6, inactive: 1, inspectionsPublished: 3 },
  tasks: { open: 8, inProgress: 5, submittedForReview: 2, redoRequired: 1, overdue: 4, createdLast30d: 30, completedLast30d: 22 },
  audits: { total: 9, last30d: 2 },
  bdas: { total: 3, last30d: 1 },
  monthly: MONTHLY,
};

describe("PlatformPage (SPEC-038 US-003 AC-2)", () => {
  it("shows the platform insights and never asks for customer dashboards", async () => {
    const fn = vi.fn(stubJson({ "/api/v1/platform/insights": INSIGHTS }));
    vi.stubGlobal("fetch", fn);
    renderWithSession(<PlatformPage />, ["SUPER_ADMIN"]);
    expect(await screen.findByText("4 active, 2 on trial, 1 expired")).toBeInTheDocument();
    expect(screen.getByText("41 of 70")).toBeInTheDocument();
    expect(screen.getByText("6 of 7")).toBeInTheDocument();
    expect(screen.getByText("Acme Pumps")).toBeInTheDocument();
    const urls = fn.mock.calls.map((c) => String(c[0]));
    expect(urls.every((u) => u.startsWith("/api/v1/platform/"))).toBe(true);
    expect(urls.some((u) => u.includes("/dashboard"))).toBe(false);
  });
});

describe("TenantsTable (SPEC-038 US-001)", () => {
  it("shows health reasons as words, never as codes", () => {
    renderWithSession(<TenantsTable items={[TENANT]} />, ["SUPER_ADMIN"]);
    expect(screen.getByText("Trial ends within 7 days")).toBeInTheDocument();
    expect(screen.getByText("Seats nearly full")).toBeInTheDocument();
    expect(screen.getByText("Fewer than 2 contacts")).toBeInTheDocument();
    expect(screen.queryByText("TRIAL_ENDING_SOON")).not.toBeInTheDocument();
    expect(screen.getByText("9 of 10")).toBeInTheDocument();
    expect(screen.getByText("jo@acme.example")).toBeInTheDocument();
  });

  it("says when there are no tenants", () => {
    renderWithSession(<TenantsTable items={[]} />, ["SUPER_ADMIN"]);
    expect(screen.getByText("No customer organisations yet.")).toBeInTheDocument();
  });
});

describe("MonitoringPage (SPEC-038 US-004)", () => {
  it("shows the organisation's counts with overdue tasks", async () => {
    vi.stubGlobal("fetch", vi.fn(stubJson({ "/api/v1/org-admin/overview": OVERVIEW })));
    renderWithSession(<MonitoringPage />, ["ORG_ADMIN"]);
    expect(await screen.findByText("Activities overdue")).toBeInTheDocument();
    expect(screen.getAllByText("Overdue").length).toBeGreaterThan(0);
    expect(screen.getByText("Pending approval")).toBeInTheDocument();
    expect(screen.getByText("Submitted for review")).toBeInTheDocument();
    expect(screen.getByText("Oct 2026")).toBeInTheDocument();
  });

  it("is refused to a role other than Org Admin without calling the API", () => {
    const fn = vi.fn(stubJson({}));
    vi.stubGlobal("fetch", fn);
    renderWithSession(<MonitoringPage />, ["MANAGER"]);
    expect(screen.getByText("Your role cannot open this page")).toBeInTheDocument();
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("platform pages are closed to tenant roles", () => {
  it("never sends a platform request for an Org Admin", () => {
    const fn = vi.fn(stubJson({}));
    vi.stubGlobal("fetch", fn);
    renderWithSession(<PlatformPage />, ["ORG_ADMIN"]);
    expect(screen.getByText("Your role cannot open this page")).toBeInTheDocument();
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("ActivityTrailPage (SPEC-038 US-005)", () => {
  const PAGE: TrailPage = {
    items: [
      {
        id: "e1",
        occurredAt: "2026-11-03T09:00:00Z",
        source: "TASK",
        action: "STATUS_CHANGED",
        summary: "Moved the task from Open to In progress.",
        actor: { id: "u1", name: "Sam Ortiz" },
        subject: { type: "TASK", id: "t1", title: "Oil change · Pump 1" },
      },
    ],
    page: 1,
    limit: 50,
    total: 120,
  };

  it("sends the page and the source filter in the query string", async () => {
    const fn = vi.fn(stubJson({ "/api/v1/org-admin/trail": PAGE }));
    vi.stubGlobal("fetch", fn);
    renderWithSession(<ActivityTrailPage />, ["ORG_ADMIN"]);
    expect(await screen.findByText("Sam Ortiz")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(fn.mock.calls.some((c) => String(c[0]).includes("page=2"))).toBe(true));

    fireEvent.change(screen.getByRole("combobox", { name: "Source" }), { target: { value: "CONTENT" } });
    await waitFor(() =>
      expect(fn.mock.calls.some((c) => /source=CONTENT/.test(String(c[0])) && /page=1/.test(String(c[0])))).toBe(true),
    );
  });
});
