import { apiRequest, authHeaders, type PageResponse } from "@/api/client";
import type { CompanyProfile } from "@/api/company";
import type { ApiUser } from "@/api/user";

export type AdminUser = ApiUser & {
  createdAt?: string;
};

export type AdminJobPost = {
  id: string | number;
  title: string;
  company?: string;
  employerName?: string;
  employerEmail?: string;
  location?: string;
  type?: string;
  salary?: string;
  currency?: string | null;
  mode?: string | null;
  experience?: string;
  latitude?: number | null;
  longitude?: number | null;
  applicationDeadline?: string | null;
  status?: string;
  hidden: boolean;
  description?: string;
  createdAt?: string;
  deletedAt?: string | null;
  blindScreeningMode?: import("@/api/blindPassport").BlindScreeningMode | null;
  blindModeEnabled?: boolean | null;
  slaDays?: number | null;
};

export type AuditAction =
  | "USER_ROLE_UPDATED"
  | "USER_RESTRICTION_UPDATED"
  | "USER_DELETED"
  | "ADMIN_JOB_CREATED"
  | "ADMIN_JOB_UPDATED"
  | "ADMIN_JOB_TRASHED"
  | "ADMIN_JOB_RESTORED"
  | "ADMIN_JOB_DELETED"
  | "JOB_APPROVED"
  | "JOB_REJECTED"
  | "CATEGORY_CREATED"
  | "CATEGORY_UPDATED"
  | "CATEGORY_DELETED"
  | "RECRUITER_APPLICATION_APPROVED"
  | "RECRUITER_APPLICATION_REJECTED"
  | "RECRUITER_FORM_FIELD_CREATED"
  | "RECRUITER_FORM_FIELD_UPDATED"
  | "RECRUITER_FORM_FIELD_DELETED"
  | "SOCIAL_REPORT_HIDDEN"
  | "SOCIAL_REPORT_DISMISSED";

export type AuditTargetType =
  | "USER"
  | "JOB"
  | "CATEGORY_OPTION"
  | "RECRUITER_APPLICATION"
  | "RECRUITER_FORM_FIELD"
  | "SOCIAL_REPORT";

export type AuditLog = {
  id: number;
  actorId?: number | null;
  actorEmail: string;
  actorRole: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId?: number | null;
  description: string;
  metadata: Record<string, string>;
  createdAt: string;
};

export type AuditLogFilters = {
  page?: number;
  size?: number;
  sortBy?: "createdAt" | "actorEmail" | "action" | "targetType" | "description";
  direction?: "asc" | "desc";
  action?: AuditAction | "";
  targetType?: AuditTargetType | "";
  actorEmail?: string;
};

export const adminApi = {
  listUsers: (token: string) =>
    apiRequest<AdminUser[]>("/api/admin/users", {
      headers: authHeaders(token),
    }),

  getUser: (token: string, userId: string | number) =>
    apiRequest<AdminUser>(`/api/admin/users/${encodeURIComponent(String(userId))}`, {
      headers: authHeaders(token),
    }),

  getUserCompanyProfile: (token: string, userId: string | number) =>
    apiRequest<CompanyProfile>(`/api/admin/users/${encodeURIComponent(String(userId))}/company`, {
      headers: authHeaders(token),
    }),

  setUserRestriction: (token: string, userId: string | number, restricted: boolean) =>
    apiRequest<AdminUser>(`/api/admin/users/${encodeURIComponent(String(userId))}/restriction`, {
      method: "PATCH",
      headers: authHeaders(token),
      body: JSON.stringify({ restricted }),
    }),

  setUserRole: (token: string, userId: string | number, role: string) =>
    apiRequest<AdminUser>(`/api/admin/users/${encodeURIComponent(String(userId))}/role`, {
      method: "PATCH",
      headers: authHeaders(token),
      body: JSON.stringify({ role }),
    }),

  listAuditLogs: (token: string, filters: AuditLogFilters = {}) =>
    apiRequest<PageResponse<AuditLog>>("/api/admin/audit-logs", {
      headers: authHeaders(token),
      params: {
        ...filters,
        action: filters.action || undefined,
        targetType: filters.targetType || undefined,
        actorEmail: filters.actorEmail || undefined,
      },
    }),

  listJobs: (token: string, includeTrash = true) =>
    apiRequest<AdminJobPost[]>("/api/admin/jobs", {
      headers: authHeaders(token),
      params: { includeTrash },
    }),

  createJob: (token: string, data: Omit<AdminJobPost, "id" | "createdAt" | "deletedAt" | "status">) =>
    apiRequest<AdminJobPost>("/api/admin/jobs", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),

  moveJobToTrash: (token: string, jobId: string | number) =>
    apiRequest<AdminJobPost>(`/api/admin/jobs/${encodeURIComponent(String(jobId))}/trash`, {
      method: "PATCH",
      headers: authHeaders(token),
    }),

  restoreJob: (token: string, jobId: string | number) =>
    apiRequest<AdminJobPost>(`/api/admin/jobs/${encodeURIComponent(String(jobId))}/restore`, {
      method: "PATCH",
      headers: authHeaders(token),
    }),

  deleteJobPermanently: (token: string, jobId: string | number) =>
    apiRequest<void>(`/api/admin/jobs/${encodeURIComponent(String(jobId))}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),

  toggleJobHidden: (token: string, jobId: string | number, hidden: boolean) =>
    apiRequest<AdminJobPost>(`/api/admin/jobs/${encodeURIComponent(String(jobId))}/hidden`, {
      method: "PATCH",
      headers: authHeaders(token),
      body: JSON.stringify({ hidden }),
    }),
};
