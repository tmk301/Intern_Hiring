import { apiRequest, authHeaders } from "@/api/client";
import type { CompanyProfile } from "@/api/company";
import type { CandidateApplication } from "@/api/jobs";
import type {
  MicroTaskConfig,
  MicroTaskFormat,
  MicroTaskRequest,
  MicroTaskSubmissionRecruiterResponse,
  RecruiterDecisionStatus,
  RecruiterSlaStatusResponse,
} from "@/api/microTask";
import type {
  AiJobDraftResponse,
  BlindScreeningMode,
  RecruiterBlindDossierResponse,
} from "@/api/blindPassport";

export type AiMicroTaskDraftResponse = {
  title: string;
  taskFormat: MicroTaskFormat;
  codeLanguage: string | null;
  durationMinutes: number;
  prompt: string;
  starterCode: string | null;
  fallbackDefenseQuestion: string;
  evaluationRubric: string | null;
  draftSource: string;
};

export type StudioTemplatePayload = {
  templateName: string;
  title?: string | null;
  experience?: string | null;
  currency?: string | null;
  salaryRange?: string | null;
  jobType?: string | null;
  workMode?: string | null;
  blindScreeningMode?: BlindScreeningMode;
  slaDays?: number;
  evaluationFocusTags?: string[];
  descriptionMarkdown?: string | null;
};

export type StudioTemplateResponse = {
  id: number;
  templateName: string;
  title: string | null;
  experience: string | null;
  currency: string | null;
  salaryRange: string | null;
  jobType: string | null;
  workMode: string | null;
  blindScreeningMode: BlindScreeningMode;
  slaDays: number;
  evaluationFocusTags: string[];
  descriptionMarkdown: string | null;
  createdAt: string | null;
};

export type RecruiterStudioOverviewResponse = {
  partnerActive: boolean;
  activeVisibleJobs: number;
  maxActiveVisibleJobs: number | null;
  aiDraftsUsed30d: number;
  aiDraftsLimit30d: number | null;
  templates: StudioTemplateResponse[];
};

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
  slaDays?: number;
  blindModeEnabled?: boolean;
  blindScreeningMode?: BlindScreeningMode;
  evaluationFocusTags?: string[] | null;
  microTask?: MicroTaskConfig | null;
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
  slaDays?: number;
  blindModeEnabled?: boolean;
  blindScreeningMode?: BlindScreeningMode;
  evaluationFocusTags?: string[] | null;
  microTask?: MicroTaskRequest | null;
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
  slaDays?: number;
  blindModeEnabled?: boolean;
  blindScreeningMode?: string;
  evaluationFocusTags?: string;
  microTaskTitle?: string;
  microTaskPrompt?: string;
  microTaskFormat?: string;
  microTaskCodeLanguage?: string;
  microTaskStarterCode?: string;
  microTaskDurationMinutes?: number;
  microTaskFallbackDefenseQuestion?: string;
  microTaskEvaluationRubric?: string;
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

  saveCompanyProfile: (token: string, formData: Record<string, string>) =>
    apiRequest<CompanyProfile>("/api/recruiter/company", {
      method: "PUT",
      headers: authHeaders(token),
      body: JSON.stringify({ formData }),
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
    status: RecruiterDecisionStatus | CandidateApplication["status"],
    options?: {
      rejectionTags?: string[];
      rejectionNote?: string | null;
    },
  ) =>
    apiRequest<{ message?: string }>(
      `/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/${encodeURIComponent(String(applicationId))}/status`,
      {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify({
          status,
          ...(options?.rejectionTags ? { rejectionTags: options.rejectionTags } : {}),
          ...(options?.rejectionNote !== undefined ? { rejectionNote: options.rejectionNote } : {}),
        }),
      },
    ),

  getSlaStatus: (token: string) =>
    apiRequest<RecruiterSlaStatusResponse>("/api/recruiter/sla-status", {
      headers: authHeaders(token),
    }),

  getApplicationSubmission: (token: string, jobId: string | number, applicationId: string | number) =>
    apiRequest<MicroTaskSubmissionRecruiterResponse>(
      `/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/${encodeURIComponent(String(applicationId))}/submission`,
      {
        headers: authHeaders(token),
      },
    ),

  generateAiJobDraft: (token: string, brief: string, language?: string) =>
    apiRequest<AiJobDraftResponse>("/api/recruiter/jobs/ai-draft", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ brief, language }),
      timeoutMs: 25000,
    }),

  generateAiMicroTask: (
    token: string,
    payload: {
      jobTitle: string;
      description?: string;
      evaluationFocusTags?: string[];
      language?: string;
    },
  ) =>
    apiRequest<AiMicroTaskDraftResponse>("/api/recruiter/jobs/ai-micro-task", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(payload),
      timeoutMs: 25000,
    }),

  getStudioOverview: (token: string) =>
    apiRequest<RecruiterStudioOverviewResponse>("/api/recruiter/studio/overview", {
      headers: authHeaders(token),
    }),

  createStudioTemplate: (token: string, payload: StudioTemplatePayload) =>
    apiRequest<StudioTemplateResponse>("/api/recruiter/studio/templates", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    }),

  deleteStudioTemplate: (token: string, templateId: number) =>
    apiRequest<void>(`/api/recruiter/studio/templates/${encodeURIComponent(String(templateId))}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),

  compareApplications: (token: string, jobId: string | number, applicationIds: number[]) =>
    apiRequest<RecruiterBlindDossierResponse[]>(
      `/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/compare`,
      {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({ applicationIds }),
      },
    ),

  getApplicationDossier: (token: string, jobId: string | number, applicationId: string | number) =>
    apiRequest<RecruiterBlindDossierResponse>(
      `/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/${encodeURIComponent(String(applicationId))}/dossier`,
      {
        headers: authHeaders(token),
      },
    ),

  getBlindReviewProgress: (token: string, jobId: string | number, applicationId: string | number) =>
    apiRequest<number>(`/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/${encodeURIComponent(String(applicationId))}/blind-review-view`, {
      headers: authHeaders(token),
    }),

  markBlindReviewViewed: (token: string, jobId: string | number, applicationId: string | number, tab: number) =>
    apiRequest<number>(`/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/${encodeURIComponent(String(applicationId))}/blind-review-view?tab=${tab}`, {
      method: "POST",
      headers: authHeaders(token),
    }),

  updateRubricScores: (
    token: string,
    jobId: string | number,
    applicationId: string | number,
    payload: { scores: Record<string, number>; note?: string | null },
  ) =>
    apiRequest<RecruiterBlindDossierResponse>(
      `/api/recruiter/jobs/${encodeURIComponent(String(jobId))}/applications/${encodeURIComponent(String(applicationId))}/rubric-score`,
      {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify(payload),
      },
    ),
};
