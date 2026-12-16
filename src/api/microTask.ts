import { apiRequest, authHeaders } from "@/api/client";

export type JobApplicationStatus =
  | "IN_PROGRESS"
  | "AWAITING_DEFENSE"
  | "BLIND_REVIEW"
  | "PENDING"
  | "REVIEWED"
  | "OVERDUE"
  | "SHORTLISTED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED_NO_RESPONSE";

export type RecruiterDecisionStatus = "SHORTLISTED" | "ACCEPTED" | "REJECTED";

export type MicroTaskFormat = "TEXT_MARKDOWN" | "CODE_EDITOR";
export type AuthenticityLevel = "HIGH" | "MEDIUM" | "LOW";
export type DefenseSource = "LLM_GEMINI" | "RECRUITER_FALLBACK";
export type AuthenticityFlag =
  | "LARGE_PASTE_BURST"
  | "FREQUENT_TAB_SWITCH"
  | "UNNATURAL_SPEED"
  | "DEFENSE_MISSED";

export type SlaMetrics = {
  onTimeRatePercent: number | null;
  avgResponseHours: number | null;
  totalEvaluated: number;
  onTimeCount: number;
  overdueActiveCount: number;
  postingBlockedBySla: boolean;
  slaDays: number | null;
  blindModeEnabled: boolean | null;
};

export type MicroTaskOverview = {
  title: string;
  taskFormat: MicroTaskFormat;
  codeLanguage: string | null;
  durationMinutes: number;
};

export type MicroTaskConfig = {
  id: number;
  title: string;
  prompt: string;
  taskFormat: MicroTaskFormat;
  codeLanguage: string | null;
  starterCode: string | null;
  durationMinutes: number;
  fallbackDefenseQuestion: string;
  evaluationRubric: string | null;
};

export type MicroTaskRequest = {
  title: string;
  prompt: string;
  taskFormat: MicroTaskFormat;
  codeLanguage?: string | null;
  starterCode?: string | null;
  durationMinutes?: number | null;
  fallbackDefenseQuestion: string;
  evaluationRubric?: string | null;
};

export type MicroTaskSubmissionSummary = {
  submittedAt: string | null;
  authenticityLevel: AuthenticityLevel | null;
  authenticityFlags: AuthenticityFlag[];
  defenseAnswered: boolean;
  totalPasteEvents: number;
  maxPasteChars: number;
  totalTabSwitches: number;
};

export type MicroTaskSessionResponse = {
  applicationId: number;
  jobId: number;
  anonymousCode: string;
  status: JobApplicationStatus;
  resumed: boolean;
  title: string;
  prompt: string;
  taskFormat: MicroTaskFormat;
  codeLanguage: string | null;
  starterCode: string | null;
  durationMinutes: number;
  draftContent: string | null;
  lastSeqNo: number;
  serverTime: string;
  startedAt: string;
  deadlineAt: string;
  remainingSeconds: number;
  defenseQuestion: string | null;
  defenseDeadlineAt: string | null;
  defenseRemainingSeconds: number | null;
};

export type MicroTaskSnapshotRequest = {
  seqNo: number;
  content?: string | null;
  pasteEventsDelta?: number;
  maxPasteCharsDelta?: number;
  tabSwitchesDelta?: number;
};

export type MicroTaskSnapshotResponse = {
  applicationId: number;
  seqNo: number;
  duplicateIgnored: boolean;
  savedAt: string;
  remainingSeconds: number;
  totalPasteEvents: number;
  maxPasteChars: number;
  totalTabSwitches: number;
};

export type MicroTaskSubmitRequest = {
  finalContent?: string | null;
  pasteEventsDelta?: number;
  maxPasteCharsDelta?: number;
  tabSwitchesDelta?: number;
  ignoreTelemetryPenalties?: boolean;
};

export type MicroTaskSubmitResponse = {
  applicationId: number;
  anonymousCode: string;
  status: JobApplicationStatus;
  submittedAt: string;
  defenseQuestion: string;
  defenseSource: DefenseSource;
  defenseStartedAt: string;
  defenseDeadlineAt: string;
  defenseRemainingSeconds: number;
};

export type MicroTaskDefenseRequest = {
  defenseAnswer?: string | null;
};

export type MicroTaskDefenseResponse = {
  applicationId: number;
  anonymousCode: string;
  status: JobApplicationStatus;
  defenseSubmittedAt: string;
  defenseMissed: boolean;
  slaDeadlineAt: string;
};

export type OverdueJobSummary = {
  jobId: number;
  jobTitle: string;
  overdueApplicationCount: number;
};

export type RecruiterSlaStatusResponse = {
  slaMetrics: SlaMetrics | null;
  slaBlockThreshold: number;
  postingBlockedBySla: boolean;
  pendingCount: number;
  dueSoonCount: number;
  overdueCount: number;
  overdueJobs: OverdueJobSummary[];
};

export type SnapshotTimelineItem = {
  seqNo: number;
  capturedAt: string;
  contentLength: number;
  deltaChars: number;
  pasteEventsDelta: number;
  maxPasteCharsDelta: number;
  tabSwitchesDelta: number;
  contentSnapshot: string | null;
};

export type MicroTaskSubmissionRecruiterResponse = {
  applicationId: number;
  jobId: number;
  anonymousCode: string | null;
  isBlind: boolean;
  unmasked: boolean;
  unmaskedAt: string | null;
  applicationStatus: JobApplicationStatus;
  slaDeadlineAt: string | null;
  applicantId: number | null;
  applicantName: string | null;
  applicantEmail: string | null;
  applicantPhone: string | null;
  applicantAvatarUrl: string | null;
  appliedCvUrl: string | null;
  taskTitle: string | null;
  taskFormat: MicroTaskFormat | null;
  codeLanguage: string | null;
  durationMinutes: number;
  evaluationRubric: string | null;
  startedAt: string | null;
  deadlineAt: string | null;
  submittedAt: string | null;
  content: string | null;
  authenticityLevel: AuthenticityLevel | null;
  authenticityFlags: AuthenticityFlag[];
  totalPasteEvents: number;
  maxPasteChars: number;
  totalTabSwitches: number;
  defenseQuestion: string | null;
  defenseSource: DefenseSource | null;
  defenseStartedAt: string | null;
  defenseDeadlineAt: string | null;
  defenseSubmittedAt: string | null;
  defenseAnswer: string | null;
  snapshots: SnapshotTimelineItem[];
};

export const microTaskApi = {
  startSession: (token: string, jobId: string | number) =>
    apiRequest<MicroTaskSessionResponse>(
      `/api/candidates/jobs/${encodeURIComponent(String(jobId))}/micro-task/start`,
      { method: "POST", headers: authHeaders(token), globalLoading: false },
    ),

  saveSnapshot: (token: string, jobId: string | number, payload: MicroTaskSnapshotRequest) =>
    apiRequest<MicroTaskSnapshotResponse>(
      `/api/candidates/jobs/${encodeURIComponent(String(jobId))}/micro-task/snapshots`,
      {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(payload),
        timeoutMs: 10000,
        globalLoading: false,
      },
    ),

  submitTask: (token: string, jobId: string | number, payload?: MicroTaskSubmitRequest) =>
    apiRequest<MicroTaskSubmitResponse>(
      `/api/candidates/jobs/${encodeURIComponent(String(jobId))}/micro-task/submit`,
      {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(payload ?? {}),
        timeoutMs: 20000,
        globalLoading: false,
      },
    ),

  submitDefense: (token: string, jobId: string | number, payload?: MicroTaskDefenseRequest) =>
    apiRequest<MicroTaskDefenseResponse>(
      `/api/candidates/jobs/${encodeURIComponent(String(jobId))}/micro-task/defense`,
      {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(payload ?? {}),
        globalLoading: false,
      },
    ),
};
