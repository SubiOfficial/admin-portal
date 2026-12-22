// SPEC-039 US-002. The lists behind the Work module pages: Lookup for procedures, routines,
// inspections, guides and BDAs (one shape for all five), and activities for tasks.

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { LookupType } from "@/lib/modules";
import { apiFetch } from "./client";

/** The fields of a LookupItemDto the module page shows (api-service lookup-item.dto.ts). */
export interface LookupItem {
  id: string;
  templateId: string;
  title: string;
  type: string;
  status: string;
  category?: string | null;
  assetName: string | null;
  updatedAt: string;
  createdByName: string;
  version?: string | null;
}

export interface LookupResponse {
  data: LookupItem[];
  meta: { total: number };
}

/** The fields of an ActivityResponseDto the Tasks page shows. */
export interface ActivityItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  assignedToName: string | null;
  dueDate: string | null;
  assetFullPath: string | null;
  type?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityCounts {
  assigned: number;
  inReview: number;
  completed: number;
  drafts: number;
  cancelled: number;
}

export interface ActivityPage {
  data: ActivityItem[];
  nextCursor: string | null;
  total?: number;
}

export const TASK_PAGE_SIZE = 50;

export function useLookupList(userId: string, type: LookupType | null) {
  return useQuery({
    queryKey: ["work", "lookup", userId, type],
    queryFn: async () => {
      const res = await apiFetch<LookupResponse>(`/activities/lookup?type=${encodeURIComponent(type as string)}`);
      const want = (type as string).toUpperCase();
      const data = want === "PROCEDURE"
        ? res.data.filter((i) => i.type === "PROCEDURE" || i.type === "GUIDE")
        : res.data.filter((i) => i.type === want);
      return { ...res, data, meta: { ...res.meta, total: data.length } };
    },
    enabled: type !== null,
  });
}

/** The fields of an api-service Audit row the Audits page shows (GET /audits, SPEC-012). */
export interface AuditItem {
  id: string;
  title: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditPage {
  total: number;
  page: number;
  limit: number;
  data: AuditItem[];
}

export const AUDIT_PAGE_SIZE = 50;

/** SPEC-040: audits are page-numbered (newest first), so Load more asks for the next page. */
export function useAuditList(userId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["work", "audits", userId],
    queryFn: ({ pageParam }) => apiFetch<AuditPage>(`/audits?page=${pageParam}&limit=${AUDIT_PAGE_SIZE}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    enabled,
  });
}

export function useDraftList(userId: string) {
  return useQuery({
    queryKey: ["work", "drafts", userId],
    queryFn: () => apiFetch<{ data: ActivityItem[] }>("/activities/drafts"),
  });
}

export function useTaskList(userId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["work", "tasks", userId],
    queryFn: ({ pageParam }) => {
      const qs = new URLSearchParams({ limit: String(TASK_PAGE_SIZE) });
      if (pageParam) qs.set("after", pageParam);
      return apiFetch<ActivityPage>(`/activities?${qs.toString()}`);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
  });
}

export function useActivityCounts() {
  return useQuery({
    queryKey: ["work", "activity-counts"],
    queryFn: () => apiFetch<ActivityCounts>("/activities/counts"),
  });
}

export interface ApprovalRow {
  kind: string;
  id: string;
  title: string;
  description?: string | null;
  status: string;
  assignedToName?: string | null;
  dueDate?: string | null;
  assetFullPath?: string | null;
  type?: string;
  activityType?: string;
  category?: string;
  createdAt?: string;
  updatedAt?: string;
  submittedAt?: string | null;
  stepCount?: number;
  progress?: { done: number; total: number } | null;
}

export interface ApprovalsResponse {
  total: number;
  data: ApprovalRow[];
  page: number;
  totalPages: number;
  counts?: Record<string, number>;
  tasksByType?: Record<string, number>;
}

export function useApprovalsList(page: number, kind?: string, type?: string, sort?: string, search?: string) {
  const params = new URLSearchParams({ page: String(page), limit: "7" });
  if (kind && kind !== "All") params.set("kind", kind);
  if (type && type !== "All") params.set("type", type);
  if (sort) params.set("sort", sort);
  if (search) params.set("search", search);
  return useQuery({
    queryKey: ["work", "approvals", page, kind, type, sort, search],
    queryFn: () => apiFetch<ApprovalsResponse>(`/approvals?${params.toString()}`),
  });
}

export interface MyTaskItem {
  id: string;
  title: string;
  status: string;
  type: string;
  assignedToName: string | null;
  assetFullPath: string | null;
  dueDate: string | null;
  createdByName: string | null;
  createdAt: string;
}

export function useMyAssignedTasks() {
  return useQuery({
    queryKey: ["work", "my-tasks"],
    queryFn: () => apiFetch<{ data: MyTaskItem[] }>("/activities/my-tasks"),
  });
}
