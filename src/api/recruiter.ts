import { apiRequest, authHeaders } from "@/api/client";
import type { CompanyProfile } from "@/api/company";
import type { CandidateApplication } from "@/api/jobs";

export type RecruiterJobPost = {
  id: string | number;
  title: string | null;
  company: string | null;
  employer_name: string | null;
  employer_email: string | null;
  location: string | null;
  type: string | null;
  salary: string | null;
  currency: string | null;
  mode: string | null;
  experience: string | null;
  latitude: number | null;
  longitude: number | null;
  applicationDeadline: string | null;
  description: string | null;
  status: string | null;
  hidden: boolean;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
};

export type RecruiterJobPayload = {
  title: string;
  company: string;
  employerName?: string;
  location: string;
  type: string;
  salary?: string;
  currency?: string | null;
  mode?: string | null;
  experience?: string;
  applicationDeadline?: string | null;
  description: string;
};

export type RecruiterJobSnapshot = {
  title?: string;
  location?: string;
  type?: string;
  salary?: string;
  currency?: string;
  mode?: string;
  experience?: string;
  applicationDeadline?: string;
  description?: string;
};

export type RecruiterJobChangeLog = {
  id: string | number;
  jobId: string | number;
  actorEmail: string;
  previousData: RecruiterJobSnapshot;
  newData: RecruiterJobSnapshot;
  changedFields: Array<keyof RecruiterJobSnapshot>;
  createdAt: string;
};

export type RecruiterApplication = {
  id: string | number;
  applicantId: string | number;
  applicantEmail: string;
  formData: Record<string, string>;
  status: "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
  reviewNote?: string;
  reviewedById?: string | number;
  reviewedAt?: string;
  createdAt?: string;
};

export const recruiterApi = {
  getCompanyProfile: (token: string) =>
    apiRequest<CompanyProfile>("/api/recruiter/company", {
      headers: authHeaders(token),
    }),

  submitApplication: (token: string, formData: Record<string, string>) =>
    apiRequest<RecruiterApplication>("/api/recruiter/applications", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ formData }),
    }),

  getPendingApplication: (token: string) =>
    apiRequest<RecruiterApplication | undefined>("/api/recruiter/applications/me/pending", {
      headers: authHeaders(token),
    }),

  listApplications: (token: string, status?: RecruiterApplication["status"]) =>
    apiRequest<RecruiterApplication[]>("/api/recruiter/applications", {
      headers: authHeaders(token),
      params: { status },
    }),

  getApplication: (token: string, id: string | number) =>
    apiRequest<RecruiterApplication>(`/api/recruiter/applications/${encodeURIComponent(String(id))}`, {
      headers: authHeaders(token),
    }),

  reviewApplication: (token: string, id: string | number, approved: boolean, reviewNote?: string) =>
    apiRequest<RecruiterApplication>(`/api/recruiter/applications/${encodeURIComponent(String(id))}/review`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ approved, reviewNote }),
    }),

  revokeApplication: (token: string, id: string | number) =>
    apiRequest<RecruiterApplication>(`/api/recruiter/applications/${encodeURIComponent(String(id))}/revoke`, {
      method: "POST",
      headers: authHeaders(token),
    }),

  restoreApplication: (token: string, id: string | number) =>
    apiRequest<RecruiterApplication>(`/api/recruiter/applications/${encodeURIComponent(String(id))}/restore`, {
      method: "POST",
      headers: authHeaders(token),
    }),

  listJobs: (token: string, includeTrash = false) =>
    apiRequest<RecruiterJobPost[]>("/api/recruiter/jobs", {
      headers: authHeaders(token),
      params: { includeTrash },
    }),

  createJob: (token: string, data: RecruiterJobPayload) =>
    apiRequest<RecruiterJobPost>("/api/recruiter/jobs", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),

  updateJob: (token: string, id: string | number, data: RecruiterJobPayload) =>
    apiRequest<RecruiterJobPost>(`/api/recruiter/jobs/${encodeURIComponent(String(id))}`, {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify(data),
    }),

  updateJobHidden: (token: string, id: string | number, hidden: boolean) =>
    apiRequest<RecruiterJobPost>(`/api/recruiter/jobs/${encodeURIComponent(String(id))}/hidden`, {
      method: "PATCH",
      headers: authHeaders(token),
      body: JSON.stringify({ hidden }),
    }),

  listJobChangeLogs: (token: string, id: string | number) =>
    apiRequest<RecruiterJobChangeLog[]>(`/api/recruiter/jobs/${encodeURIComponent(String(id))}/change-logs`, {
      headers: authHeaders(token),
    }),

  deleteJob: (token: string, id: string | number) =>
    apiRequest<void>(`/api/recruiter/jobs/${encodeURIComponent(String(id))}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),

  restoreJob: (token: string, id: string | number) =>
    apiRequest<RecruiterJobPost>(`/api/recruiter/jobs/${encodeURIComponent(String(id))}/restore`, {
      method: "PATCH",
      headers: authHeaders(token),
    }),

  listJobApplications: (token: string, jobId: string | number) =>
    apiRequest<CandidateApplication[]>(`/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications`, {
      headers: authHeaders(token),
    }),

  updateApplicationStatus: (
    token: string,
    jobId: string | number,
    applicationId: string | number,
    status: CandidateApplication["status"],
  ) =>
    apiRequest<CandidateApplication>(
      `/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/${encodeURIComponent(String(applicationId))}/status`,
      {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify({ status }),
      },
    ),
};
