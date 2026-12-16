import { apiRequest, authHeaders } from "@/api/client";
import type { MicroTaskConfig } from "@/api/microTask";
import type { BlindScreeningMode } from "@/api/blindPassport";

export type ModeratorJobPost = {
  id: string | number;
  title: string;
  description?: string;
  company?: string;
  location?: string;
  salary?: string;
  currency?: string | null;
  mode?: string | null;
  type?: string;
  experience?: string;
  status?: string;
  hidden: boolean;
  employerName?: string;
  employerEmail?: string;
  recruiterId?: string | number;
  recruiterName?: string;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  slaDays?: number;
  blindModeEnabled?: boolean;
  blindScreeningMode?: BlindScreeningMode;
  evaluationFocusTags?: string[] | null;
  microTask?: MicroTaskConfig | null;
};

export const moderatorApi = {
  listAllJobs: (token: string) =>
    apiRequest<ModeratorJobPost[]>("/api/moderator/jobs", {
      headers: authHeaders(token),
    }),

  listPendingJobs: (token: string) =>
    apiRequest<ModeratorJobPost[]>("/api/moderator/jobs/pending", {
      headers: authHeaders(token),
    }),

  getJobDetail: (token: string, jobId: string | number) =>
    apiRequest<ModeratorJobPost>(`/api/moderator/jobs/${encodeURIComponent(String(jobId))}`, {
      headers: authHeaders(token),
    }),

  approveJob: (token: string, jobId: string | number) =>
    apiRequest<ModeratorJobPost>(`/api/moderator/jobs/${encodeURIComponent(String(jobId))}/approve`, {
      method: "PATCH",
      headers: authHeaders(token),
    }),

  rejectJob: (token: string, jobId: string | number) =>
    apiRequest<ModeratorJobPost>(`/api/moderator/jobs/${encodeURIComponent(String(jobId))}/reject`, {
      method: "PATCH",
      headers: authHeaders(token),
    }),

  toggleJobHidden: (token: string, jobId: string | number, hidden: boolean) =>
    apiRequest<ModeratorJobPost>(`/api/moderator/jobs/${encodeURIComponent(String(jobId))}/hidden`, {
      method: "PATCH",
      headers: authHeaders(token),
      body: JSON.stringify({ hidden }),
    }),

  trashJob: (token: string, jobId: string | number) =>
    apiRequest<ModeratorJobPost>(`/api/moderator/jobs/${encodeURIComponent(String(jobId))}/trash`, {
      method: "PATCH",
      headers: authHeaders(token),
    }),

  restoreJob: (token: string, jobId: string | number) =>
    apiRequest<ModeratorJobPost>(`/api/moderator/jobs/${encodeURIComponent(String(jobId))}/restore`, {
      method: "PATCH",
      headers: authHeaders(token),
    }),

  deleteJobPermanently: (token: string, jobId: string | number) =>
    apiRequest<void>(`/api/moderator/jobs/${encodeURIComponent(String(jobId))}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),
};
