import { afterEach, describe, expect, it, vi } from "vitest";
import { SIGN_IN_ATTEMPT_KEY, setAuthMode, writeDevRole } from "@/lib/api/client";
import { NoDevIdentity, devSession, fetchSession, rolesOf, toPortalUser } from "../session";

afterEach(() => {
  vi.unstubAllGlobals();
  setAuthMode("entra");
  window.sessionStorage.clear();
});

describe("rolesOf (role comes from GET /users/me, never a token)", () => {
  it("collects distinct known roles in any casing", () => {
    expect(rolesOf({ user: { id: "u", orgId: "o" }, roles: [{ role: "SUPERVISOR" }, { role: "Supervisor" }, { role: "MANAGER" }] })).toEqual([
      "SUPERVISOR",
      "MANAGER",
    ]);
  });
  it("ignores unknown roles", () => {
    expect(rolesOf({ user: { id: "u", orgId: "o" }, roles: [{ role: "LEADER" }] })).toEqual([]);
  });
});

describe("toPortalUser", () => {
  it("joins first and last name, else uses the email", () => {
    expect(toPortalUser({ id: "u", orgId: "o", firstName: "Pat", lastName: "Super" }).displayName).toBe("Pat Super");
    expect(toPortalUser({ id: "u", orgId: "o", email: "pat@x.com" }).displayName).toBe("pat@x.com");
  });
});

describe("fetchSession", () => {
  it("entra: reads /users/me", async () => {
    const fn = vi.fn(async () => new Response(JSON.stringify({ user: { id: "u1", orgId: "o1", email: "a@b.c" }, roles: [{ role: "ORG_ADMIN" }] })));
    vi.stubGlobal("fetch", fn);
    await expect(fetchSession()).resolves.toMatchObject({ user: { id: "u1" }, roles: ["ORG_ADMIN"] });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  // PR 1539 review (cycle 2): a confirmed session clears the sign-in loop guard, so a later expiry
  // signs in again instead of showing the problem page.
  it("entra: a good /users/me clears the sign-in attempt", async () => {
    window.sessionStorage.setItem(SIGN_IN_ATTEMPT_KEY, String(Date.now()));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ user: { id: "u1", orgId: "o1" }, roles: [{ role: "MANAGER" }] }))));
    await fetchSession();
    expect(window.sessionStorage.getItem(SIGN_IN_ATTEMPT_KEY)).toBeNull();
  });

  it("dev: tries the API and falls back to the synthetic session on error", async () => {
    const fn = vi.fn(async () => new Response("", { status: 500 }));
    vi.stubGlobal("fetch", fn);
    setAuthMode("dev");
    writeDevRole("EXPERT");
    await expect(fetchSession()).resolves.toEqual(devSession("EXPERT"));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("dev: no picked role means NoDevIdentity", async () => {
    setAuthMode("dev");
    await expect(fetchSession()).rejects.toBeInstanceOf(NoDevIdentity);
  });
});
