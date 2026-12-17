import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "./client";

export interface WebInvitation {
  id: string;
  email: string;
  role: string;
  menuPermissions: string[];
  invitedByName: string | null;
  message: string | null;
  expiresAt: string;
  status: "PENDING" | "SENT" | "ACCEPTED" | "EXPIRED" | "REVOKED";
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface InvitationValidation {
  email: string;
  role: string;
  orgName: string;
  menuPermissions: string[];
  invitedByName: string | null;
  expiresAt: string;
}

export interface CreateInvitationDto {
  email: string;
  role: string;
  menuPermissions: string[];
  expiryDays: string;
  message?: string;
}

export function useInvitations() {
  return useQuery({
    queryKey: ["invitations"],
    queryFn: () => apiFetch<{ items: WebInvitation[]; total: number }>("/invitations"),
  });
}

export function useCreateInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateInvitationDto) =>
      apiFetch<{ id: string; emailSent: boolean; emailError: string | null }>("/invitations", {
        method: "POST",
        json: data,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invitations"] });
      qc.invalidateQueries({ queryKey: ["org-admin", "users"] });
      qc.invalidateQueries({ queryKey: ["org-admin", "users-stats"] });
    },
  });
}

export function useResendInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ success: boolean }>(`/invitations/${id}/resend`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations"] }),
  });
}

export function useRevokeInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ success: boolean }>(`/invitations/${id}/revoke`, { method: "PUT" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invitations"] }),
  });
}

export function useValidateInvitation(token: string | null) {
  return useQuery({
    queryKey: ["invitation-validate", token],
    queryFn: () => apiFetch<InvitationValidation>(`/invitations/validate/${token}`),
    enabled: !!token,
    retry: false,
  });
}

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: ({ token, firstName, lastName }: { token: string; firstName: string; lastName: string }) =>
      apiFetch<{ success: boolean; message: string }>(`/invitations/accept/${token}`, {
        method: "POST",
        json: { firstName, lastName },
      }),
  });
}

export function useMyMenuPermissions() {
  return useQuery({
    queryKey: ["my-menu-permissions"],
    queryFn: () => apiFetch<{ menuKeys: string[] | null }>("/invitations/my-permissions"),
  });
}
