import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "./client";

export interface OrgUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  status: string;
  roles: string[];
  lastLoginAt: string | null;
  createdAt: string | null;
}

export interface UserStats {
  total: number;
  active: number;
  invited: number;
  suspended: number;
  deactivated: number;
  activeLast30d: number;
  byRole: Record<string, number>;
}

export interface OrgBilling {
  orgName: string;
  subscription: { status: string; trialEndsAt: string | null };
  seats: { limit: number; used: number };
  plan: { industry: string | null; country: string | null };
  createdAt: string;
}

export function useOrgUsers(userId: string) {
  return useQuery({
    queryKey: ["org-admin", "users", userId],
    queryFn: () => apiFetch<{ items: OrgUser[]; total: number }>("/org-admin/users"),
  });
}

export function useUserStats(userId: string) {
  return useQuery({
    queryKey: ["org-admin", "users-stats", userId],
    queryFn: () => apiFetch<UserStats>("/org-admin/users/stats"),
  });
}

export function useOrgBilling(userId: string) {
  return useQuery({
    queryKey: ["org-admin", "billing", userId],
    queryFn: () => apiFetch<OrgBilling>("/org-admin/billing"),
  });
}
