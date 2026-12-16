import { apiRequest, authHeaders } from "@/api/client";
import type { JobApplicationStatus, MicroTaskSubmissionRecruiterResponse } from "@/api/microTask";

export type BlindScreeningMode =
  | "STANDARD_CV"
  | "BLIND_CV_ONLY"
  | "BLIND_CV_WITH_VIVA"
  | "MICRO_TASK";

export type ArtifactType = "GITHUB_REPO" | "CODE_SNIPPET" | "CASE_STUDY_DOC";
export type VivaProofStatus = "IN_VIVA" | "COMPLETED" | "EXPIRED";
export type AuthenticationVerdict =
  | "VERIFIED_AUTHOR"
  | "LIKELY_AUTHENTIC"
  | "NEEDS_LIVE_CHECK"
  | "SUSPICIOUS_ASSISTANCE";
export type VivaFocusDimension =
  | "ARCHITECTURAL_DECISION"
  | "EDGE_CASE_FAILURE"
  | "IMPLEMENTATION_PINPOINT";
export type BlindCvExtractionSource = "LLM_GEMINI" | "DETERMINISTIC_PARSER";
export type VivaQuestionSource = "LLM_GEMINI" | "STRUCTURAL_FALLBACK";

export type RedactedCategoryStat = {
  category: string;
  count: number;
  maskedExamples: string[];
};

export type BlindProjectItem = {
  title: string;
  role: string;
  duration: string;
  techStack: string[];
  highlights: string[];
};

export type BlindExperienceItem = {
  role: string;
  organizationDescriptor: string;
  duration: string;
  highlights: string[];
};

export type BlindCvProfile = {
  id: number;
  sourceCvId: string | null;
  sourceFileName: string | null;
  headlineRole: string | null;
  summaryBlind: string | null;
  skills: string[];
  projects: BlindProjectItem[];
  experience: BlindExperienceItem[];
  achievements: string[];
  spokenLanguages: string[];
  redactedItems: RedactedCategoryStat[];
  redactedCount: number;
  extractionSource: BlindCvExtractionSource;
  active: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type VivaScoreBreakdown = {
  architecturalOwnership: number;
  edgeCaseReasoning: number;
  behavioralAuthenticity: number;
};

export type WorkVivaTurn = {
  turnNumber: number;
  focusDimension: VivaFocusDimension;
  questionText: string;
  questionSource: VivaQuestionSource;
  answerText: string | null;
  startedAt: string;
  deadlineAt: string;
  answeredAt: string | null;
  remainingSeconds: number;
  firstKeyLatencyMs: number | null;
  pasteChars: number;
  tabSwitches: number;
  fullscreenExits: number;
  monotonicTypingRatio: number | null;
  turnScore: number | null;
  aiObservation: string | null;
  referencePath?: string | null;
  referenceExcerpt?: string | null;
};

export type VivaTurnTelemetry = {
  answerText: string;
  firstKeyLatencyMs?: number | null;
  pasteChars?: number;
  pasteEvents?: number;
  tabSwitches?: number;
  fullscreenExits?: number;
  monotonicTypingRatio?: number | null;
  ignoreTelemetryPenalties?: boolean;
};

export type WorkAuthenticityProof = {
  proofId: number;
  artifactType: ArtifactType;
  originalUrl: string | null;
  originalTitle: string | null;
  blindTitle: string;
  techStack: string[];
  anonymousArchitectureDigest: string | null;
  status: VivaProofStatus;
  currentTurn: number;
  totalTurns: number;
  turnDeadlineAt: string | null;
  currentQuestion: WorkVivaTurn | null;
  turns: WorkVivaTurn[];
  totalPasteEvents: number;
  maxPasteChars: number;
  totalTabSwitches: number;
  fullscreenExitCount: number;
  avgFirstKeyLatencyMs: number | null;
  authenticityScore: number | null;
  verdict: AuthenticationVerdict | null;
  scoreBreakdown: VivaScoreBreakdown | null;
  authenticityFlags: string[];
  startedAt: string | null;
  completedAt: string | null;
  practiceMode?: boolean;
};

export type VivaProofSummary = {
  proofId: number;
  artifactType: ArtifactType;
  blindTitle: string;
  authenticityScore: number | null;
  verdict: AuthenticationVerdict | null;
  authenticityFlags: string[];
  completedAt: string | null;
};

export type BlindPassportOverviewResponse = {
  activeBlindCv: BlindCvProfile | null;
  workProofs: WorkAuthenticityProof[];
};

export type StartVivaJsonPayload = {
  artifactType: ArtifactType;
  githubUrl?: string;
  title?: string;
  codeLanguage?: string;
  techStack?: string[];
  content?: string;
  practiceMode?: boolean;
};

export type BlindCvFitCheckResponse = {
  jobId: number;
  matchScore: number;
  matchedAreas: string[];
  missingAreas: string[];
  suggestions: string[];
  analysisSource: string;
};

export type AiJobDraftResponse = {
  title: string;
  description: string;
  jobType: string;
  workMode: string;
  experience: string;
  salaryRange: string;
  currency: string;
  blindScreeningMode: BlindScreeningMode;
  evaluationFocusTags: string[];
  slaDays: number;
  draftSource: string;
};

export type RecruiterBlindDossierResponse = {
  applicationId: number;
  jobId: number;
  jobTitle: string;
  blindScreeningMode: BlindScreeningMode;
  evaluationFocusTags: string[];
  anonymousCode: string | null;
  isBlind: boolean;
  unmasked: boolean;
  unmaskedAt: string | null;
  applicationStatus: JobApplicationStatus;
  appliedAt: string | null;
  slaDeadlineAt: string | null;
  applicantId: number | null;
  applicantName: string | null;
  applicantEmail: string | null;
  applicantPhone: string | null;
  applicantAvatarUrl: string | null;
  appliedCvUrl: string | null;
  blindCv: BlindCvProfile | null;
  authenticityProof: WorkAuthenticityProof | null;
  microTaskSubmission: MicroTaskSubmissionRecruiterResponse | null;
  rubricScores: Record<string, number>;
  rubricNote: string | null;
};

export const resolveEffectiveScreeningMode = (
  mode?: BlindScreeningMode | null,
  blindModeEnabled?: boolean | null,
): BlindScreeningMode => {
  if (mode && mode !== "STANDARD_CV") {
    return mode;
  }
  return blindModeEnabled ? "MICRO_TASK" : "STANDARD_CV";
};

export const blindPassportApi = {
  getOverview: (token: string) =>
    apiRequest<BlindPassportOverviewResponse>("/api/candidates/blind-passport", {
      headers: authHeaders(token),
    }),

  generateBlindCvFromCvId: (token: string, cvId: string) =>
    apiRequest<BlindCvProfile>("/api/candidates/blind-passport/blind-cv", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ cvId }),
      timeoutMs: 30000,
    }),

  generateBlindCvFromFile: (token: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<BlindCvProfile>("/api/candidates/blind-passport/blind-cv", {
      method: "POST",
      headers: authHeaders(token),
      body: formData,
      timeoutMs: 30000,
    });
  },

  startVivaJson: (token: string, payload: StartVivaJsonPayload) =>
    apiRequest<WorkAuthenticityProof>("/api/candidates/blind-passport/viva/start", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(payload),
      timeoutMs: 30000,
    }),

  startVivaMultipart: (token: string, formData: FormData) =>
    apiRequest<WorkAuthenticityProof>("/api/candidates/blind-passport/viva/start", {
      method: "POST",
      headers: authHeaders(token),
      body: formData,
      timeoutMs: 30000,
    }),

  submitVivaAnswer: (token: string, proofId: number, payload: VivaTurnTelemetry) =>
    apiRequest<WorkAuthenticityProof>(
      `/api/candidates/blind-passport/viva/${encodeURIComponent(String(proofId))}/answer`,
      {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(payload),
        timeoutMs: 25000,
        globalLoading: false,
      },
    ),

  deleteVivaProof: (token: string, proofId: number) =>
    apiRequest<void>(
      `/api/candidates/blind-passport/viva/${encodeURIComponent(String(proofId))}`,
      {
        method: "DELETE",
        headers: authHeaders(token),
      },
    ),

  checkJobFit: (token: string, jobId: number, language?: string) =>
    apiRequest<BlindCvFitCheckResponse>("/api/candidates/blind-passport/fit-check", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ jobId, language }),
      timeoutMs: 25000,
    }),
};
