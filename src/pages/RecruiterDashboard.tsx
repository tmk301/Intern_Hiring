import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Award,
  Briefcase,
  Building2,
  CalendarDays,
  ChevronDown,
  Clock,
  Columns2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  Wand2,
  CheckCircle2,
  X,
  XCircle,
  FileText,
  History,
  Hourglass,
  Pencil,
  RotateCcw,
} from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/context/AuthContext";
import { isRecruiterRole } from "@/lib/roles";
import {
  recruiterApi,
  CandidateApplication,
  CompanyProfile,
  isApiError,
  isUserMember,
  type AuthenticityLevel,
  type RecruiterDecisionStatus,
  type RecruiterJobChangeLog,
  type RecruiterJobPost,
  type RecruiterJobSnapshot,
  type RecruiterSlaStatusResponse,
} from "@/lib/api";
import { resolveEffectiveScreeningMode } from "@/api/blindPassport";
import {
  getAllowedRecruiterTransitions,
  getAuthenticityBadgeClassName,
  getReviewStatusBadgeClassName,
  getReviewStatusTranslationKey,
  getRoleBadgeDarkClassName,
  normalizeRoleName,
} from "@/lib/dashboardStyles";
import { BlindModeBadge } from "@/components/jobs/BlindModeBadge";
import { SlaCommitmentBadge } from "@/components/jobs/SlaCommitmentBadge";
import { RecruiterSlaBanner } from "@/features/recruiter/RecruiterSlaBanner";
import { RejectionFeedbackDialog } from "@/features/recruiter/RejectionFeedbackDialog";
import { BlindSubmissionReviewDialog } from "@/features/recruiter/BlindSubmissionReviewDialog";
import { BlindAssessmentCockpitDialog } from "@/features/recruiter/BlindAssessmentCockpitDialog";
import { BlindCandidateCompareDialog } from "@/features/recruiter/BlindCandidateCompareDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { EmptyStateMessage } from "@/components/ui/empty-state-icon";
import { paginateItems } from "@/lib/pagination";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  compareNullable,
  formatDateOnly,
  formatDateTime,
  getSlaRemainingInfo,
  getAppLocale,
  getTimeValue,
} from "@/lib/formatters";
import { useSanityInterfaceText } from "@/lib/sanityInterfaceText";
import { SanityPageSections } from "@/components/sanity/SanityPageSections";

type JobSortKey = "title" | "company" | "type" | "applicationDeadline" | "status" | "createdAt";
type ApplicationSortKey = "applicant" | "jobTitle" | "status" | "appliedAt";
type SortDirection = "asc" | "desc";

type RecruiterJob = RecruiterJobPost;

const getAuthenticityLabelKey = (level?: AuthenticityLevel | null) => {
  switch (level) {
    case "HIGH":
      return "microTask.review.levelHigh";
    case "MEDIUM":
      return "microTask.review.levelMedium";
    case "LOW":
      return "microTask.review.levelLow";
    default:
      return "sla.badge.noData";
  }
};

type JobHistoryVersion = {
  id: string;
  label: string;
  data: RecruiterJobSnapshot;
  changedFields: Array<keyof RecruiterJobSnapshot>;
  createdAt?: string;
};

type JobSnapshotField = keyof RecruiterJobSnapshot;

const JOB_SNAPSHOT_FIELDS: JobSnapshotField[] = [
  "title",
  "location",
  "type",
  "salary",
  "experience",
  "applicationDeadline",
  "slaDays",
  "blindModeEnabled",
  "description",
];

const MICRO_TASK_SNAPSHOT_FIELDS: JobSnapshotField[] = [
  "microTaskTitle",
  "microTaskFormat",
  "microTaskCodeLanguage",
  "microTaskDurationMinutes",
  "microTaskPrompt",
  "microTaskStarterCode",
  "microTaskFallbackDefenseQuestion",
  "microTaskEvaluationRubric",
];

const normalizeStatus = (status?: string | null) => status?.trim().toUpperCase() || "PENDING";

const isHiddenJob = (job: RecruiterJob) => job.hidden;

const isDeletedJob = (job: RecruiterJob) => Boolean(job.deleted_at);

const isActiveJob = (job: RecruiterJob) => !isDeletedJob(job);

const getJobStatusSortValue = (job: RecruiterJob) =>
  normalizeStatus(job.status);

const compareJobs = (first: RecruiterJob, second: RecruiterJob, key: JobSortKey, direction: SortDirection) => {
  switch (key) {
    case "title":
      return compareNullable(first.title, second.title, direction);
    case "company":
      return compareNullable(first.company, second.company, direction);
    case "type":
      return compareNullable(first.type, second.type, direction);
    case "applicationDeadline":
      return compareNullable(getTimeValue(first.applicationDeadline), getTimeValue(second.applicationDeadline), direction);
    case "status":
      return compareNullable(getJobStatusSortValue(first), getJobStatusSortValue(second), direction);
    case "createdAt":
      return compareNullable(getTimeValue(first.created_at), getTimeValue(second.created_at), direction);
    default:
      return 0;
  }
};

const compareApplications = (
  first: CandidateApplication,
  second: CandidateApplication,
  key: ApplicationSortKey,
  direction: SortDirection,
) => {
  switch (key) {
    case "applicant":
      return compareNullable(
        `${first.applicantName ?? first.anonymousCode ?? ""} ${first.applicantEmail ?? ""}`.trim(),
        `${second.applicantName ?? second.anonymousCode ?? ""} ${second.applicantEmail ?? ""}`.trim(),
        direction,
      );
    case "jobTitle":
      return compareNullable(first.jobTitle, second.jobTitle, direction);
    case "status":
      return compareNullable(first.status, second.status, direction);
    case "appliedAt":
      return compareNullable(getTimeValue(first.appliedAt), getTimeValue(second.appliedAt), direction);
    default:
      return 0;
  }
};

const RecruiterDashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const uiText = useSanityInterfaceText("/recruiter");
  const navigate = useNavigate();
  const { user, token, isAuthenticated, isLoading } = useAuth();
  const [jobs, setJobs] = useState<RecruiterJob[]>([]);
  const [slaStatus, setSlaStatus] = useState<RecruiterSlaStatusResponse | null>(null);
  const [loadingSlaStatus, setLoadingSlaStatus] = useState(false);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null);
  const [loadingCompanyProfile, setLoadingCompanyProfile] = useState(true);
  const [actionId, setActionId] = useState<string | number | null>(null);
  const [jobPendingDelete, setJobPendingDelete] = useState<RecruiterJob | null>(null);
  const [isJobListOpen, setIsJobListOpen] = useState(true);
  const [isApplicationsOpen, setIsApplicationsOpen] = useState(true);
  const [historyJob, setHistoryJob] = useState<RecruiterJob | null>(null);
  const [jobHistory, setJobHistory] = useState<RecruiterJobChangeLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [searchParams] = useSearchParams();
  const [jobSort, setJobSort] = useState<{ key: JobSortKey; direction: SortDirection }>({
    key: "createdAt",
    direction: "desc",
  });
  const [applicationSort, setApplicationSort] = useState<{ key: ApplicationSortKey; direction: SortDirection }>({
    key: "appliedAt",
    direction: "desc",
  });
  const [jobPage, setJobPage] = useState(1);
  const [jobPageSize, setJobPageSize] = useState(10);
  const [applicationPage, setApplicationPage] = useState(1);
  const [applicationPageSize, setApplicationPageSize] = useState(10);

  // State quản lý ứng viên
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const markApplicationViewed = useCallback((jobId: string | number, applicationId: string | number) => {
    setApplications((current) => current.map((application) =>
      String(application.jobId) === String(jobId) && String(application.id) === String(applicationId)
        ? { ...application, blindReviewViewedAt: application.blindReviewViewedAt || new Date().toISOString() }
        : application,
    ));
  }, []);
  const [loadingApps, setLoadingApps] = useState(false);

  const [jobSearch, setJobSearch] = useState("");
  const [appSearch, setAppSearch] = useState("");

  // State bộ lọc bài đăng của tôi
  const [jobFilterStatus, setJobFilterStatus] = useState<string>("ALL");
  const [jobFilterVisibility, setJobFilterVisibility] = useState<string>("ALL");
  const [jobFilterCreatedAt, setJobFilterCreatedAt] = useState<string>("");
  const [jobFilterDeadline, setJobFilterDeadline] = useState<string>("");
  const jobCreatedDateRef = useRef<HTMLInputElement>(null);
  const jobDeadlineDateRef = useRef<HTMLInputElement>(null);

  // State bộ lọc hồ sơ ứng tuyển
  const [appFilterStatus, setAppFilterStatus] = useState<string>("ALL");
  const [appFilterAppliedAt, setAppFilterAppliedAt] = useState<string>("");
  const [appFilterJobId, setAppFilterJobId] = useState<string | null>(null);
  const [reviewingApp, setReviewingApp] = useState<CandidateApplication | null>(null);
  const [cockpitApp, setCockpitApp] = useState<CandidateApplication | null>(null);
  const [standardCvApp, setStandardCvApp] = useState<CandidateApplication | null>(null);
  const standardCvTitleRef = useRef<HTMLHeadingElement>(null);
  const [compareSelection, setCompareSelection] = useState<{ jobId: number; appIds: number[] } | null>(null);
  const [compareDialogOpen, setCompareDialogOpen] = useState(false);
  const [rejectingApp, setRejectingApp] = useState<CandidateApplication | null>(null);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const isPartner = isUserMember(user);

  // Refs to cards for scrolling
  const slaBannerRef = useRef<HTMLDivElement>(null);
  const jobListRef = useRef<HTMLDivElement>(null);
  const applicationsRef = useRef<HTMLDivElement>(null);

  const scrollToElement = (ref: React.RefObject<HTMLDivElement | null>) => {
    if (ref.current) {
      const offset = 80; // offset of sticky navbar
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = ref.current.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth",
      });
    }
  };

  const recruiterEmail = user?.email ?? "";
  const activeJobs = useMemo(() => jobs.filter(isActiveJob), [jobs]);
  const visibleJobs = useMemo(() => activeJobs.filter((job) => !isHiddenJob(job)), [activeJobs]);
  const hiddenJobs = useMemo(() => activeJobs.filter(isHiddenJob), [activeJobs]);
  const acceptedApplications = useMemo(
    () => applications.filter((application) => application.status === "ACCEPTED"),
    [applications],
  );
  const rejectedApplications = useMemo(
    () => applications.filter((application) => application.status === "REJECTED"),
    [applications],
  );
  const sortedJobs = useMemo(
    () => [...jobs].sort((first, second) => compareJobs(first, second, jobSort.key, jobSort.direction)),
    [jobSort.direction, jobSort.key, jobs],
  );

  useEffect(() => {
    setJobPage(1);
  }, [jobSort.direction, jobSort.key, jobSearch]);

  useEffect(() => {
    setApplicationPage(1);
  }, [applicationSort.direction, applicationSort.key, appSearch]);

  const filteredJobs = useMemo(() => {
    return sortedJobs.filter((job) => {
      const deleted = isDeletedJob(job);

      if (jobFilterVisibility === "TRASH") {
        if (!deleted) return false;
      } else {
        if (deleted) return false;

        const hidden = isHiddenJob(job);
        if (jobFilterVisibility === "VISIBLE" && hidden) return false;
        if (jobFilterVisibility === "HIDDEN" && !hidden) return false;
      }

      if (jobFilterStatus !== "ALL") {
        const normalized = normalizeStatus(job.status);
        if (normalized !== jobFilterStatus) return false;
      }

      if (jobFilterCreatedAt) {
        if (!job.created_at || !job.created_at.startsWith(jobFilterCreatedAt)) {
          return false;
        }
      }

      if (jobFilterDeadline) {
        if (!job.applicationDeadline || job.applicationDeadline !== jobFilterDeadline) {
          return false;
        }
      }

      if (jobSearch) {
        const titleMatches = job.title?.toLowerCase().includes(jobSearch.toLowerCase());
        const typeMatches = job.type?.toLowerCase().includes(jobSearch.toLowerCase());
        if (!titleMatches && !typeMatches) return false;
      }

      return true;
    });
  }, [sortedJobs, jobFilterVisibility, jobFilterStatus, jobFilterCreatedAt, jobFilterDeadline, jobSearch]);

  const sortedApplications = useMemo(
    () =>
      [...applications].sort((first, second) =>
        compareApplications(first, second, applicationSort.key, applicationSort.direction),
      ),
    [applicationSort.direction, applicationSort.key, applications],
  );

  const filteredApplications = useMemo(() => {
    return sortedApplications.filter((app) => {
      if (appFilterJobId && String(app.jobId) !== appFilterJobId) {
        return false;
      }

      if (appFilterStatus !== "ALL") {
        if (appFilterStatus === "ACCEPTED") {
          if (app.status !== "ACCEPTED") return false;
        } else if (appFilterStatus === "PENDING") {
          if (app.status !== "PENDING" && app.status !== "REVIEWED") return false;
        } else {
          if (app.status !== appFilterStatus) return false;
        }
      }

      if (appFilterAppliedAt) {
        if (!app.appliedAt || !app.appliedAt.startsWith(appFilterAppliedAt)) {
          return false;
        }
      }

      if (appSearch) {
        const query = appSearch.toLowerCase();
        const nameMatches = app.applicantName?.toLowerCase().includes(query);
        const emailMatches = app.applicantEmail?.toLowerCase().includes(query);
        const codeMatches = app.anonymousCode?.toLowerCase().includes(query);
        const titleMatches = app.jobTitle?.toLowerCase().includes(query);
        if (!nameMatches && !emailMatches && !codeMatches && !titleMatches) return false;
      }

      return true;
    });
  }, [sortedApplications, appFilterJobId, appFilterStatus, appFilterAppliedAt, appSearch]);

  const paginatedJobs = useMemo(
    () => paginateItems(filteredJobs, jobPage, jobPageSize),
    [jobPage, jobPageSize, filteredJobs],
  );
  const showingTrashedJobs = jobFilterVisibility === "TRASH";
  const paginatedApplications = useMemo(
    () => paginateItems(filteredApplications, applicationPage, applicationPageSize),
    [applicationPage, applicationPageSize, filteredApplications],
  );

  useEffect(() => {
    setJobPage(1);
  }, [jobSort.direction, jobSort.key, jobFilterStatus, jobFilterVisibility, jobFilterCreatedAt, jobFilterDeadline]);

  useEffect(() => {
    setApplicationPage(1);
  }, [applicationSort.direction, applicationSort.key, appFilterJobId, appFilterStatus, appFilterAppliedAt]);

  useEffect(() => {
    const focus = searchParams.get("focus");
    const jobIdParam = searchParams.get("jobId");
    if (!focus && !jobIdParam) return;

    if (focus === "overdue") {
      setAppFilterStatus("OVERDUE");
      setIsApplicationsOpen(true);
    } else if (focus === "applications") {
      setIsApplicationsOpen(true);
    }

    if (jobIdParam) {
      setAppFilterJobId(jobIdParam);
      setIsApplicationsOpen(true);
    }

    window.requestAnimationFrame(() => {
      scrollToElement(applicationsRef);
    });
  }, [searchParams]);

  useEffect(() => {
    if (!token) {
      setCompanyProfile(null);
      setLoadingCompanyProfile(false);
      return;
    }

    let mounted = true;
    setLoadingCompanyProfile(true);

    recruiterApi
      .getCompanyProfile(token)
      .then((profile) => {
        if (mounted) setCompanyProfile(profile);
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        setCompanyProfile(null);
        if (!isApiError(error) || (error.status !== 400 && error.status !== 404)) {
          toast.error(error instanceof Error ? error.message : t("recruiter.toast.companyProfileLoadError"));
        }
      })
      .finally(() => {
        if (mounted) setLoadingCompanyProfile(false);
      });

    return () => {
      mounted = false;
    };
  }, [t, token]);

  // Load danh sách công việc
  const loadJobs = useCallback(async () => {
    if (!recruiterEmail || !token) {
      setJobs([]);
      setLoadingJobs(false);
      return;
    }

    setLoadingJobs(true);
    try {
      const data = await recruiterApi.listJobs(token);
      setJobs(data ?? []);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("recruiter.toast.loadError"));
      setJobs([]);
    } finally {
      setLoadingJobs(false);
    }
  }, [recruiterEmail, t, token]);

  const loadSlaStatus = useCallback(async () => {
    if (!token) {
      setSlaStatus(null);
      return;
    }
    setLoadingSlaStatus(true);
    try {
      const data = await recruiterApi.getSlaStatus(token);
      setSlaStatus(data);
    } catch {
      // Non-fatal: banner remains hidden or preserves last known status
    } finally {
      setLoadingSlaStatus(false);
    }
  }, [token]);

  useEffect(() => {
    loadJobs();
    loadSlaStatus();
  }, [loadJobs, loadSlaStatus]);

  // Load danh sách ứng viên (Dựa trên mảng jobs đã có)
  const loadApplications = useCallback(async () => {
    if (!token) return;

    const jobsForApplications = jobs.filter(isActiveJob);

    if (jobsForApplications.length === 0) {
      setApplications([]);
      setLoadingApps(false);
      return;
    }

    setLoadingApps(true);
    try {
      // Gọi API lấy danh sách ứng viên cho từng công việc
      const promises = jobsForApplications.map(job =>
        recruiterApi.listJobApplications(token, job.id).catch(() => [])
      );

      const results = await Promise.all(promises);
      const allApplications = results.flat();

      // Sắp xếp mới nhất lên đầu
      allApplications.sort((a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime());

      setApplications(allApplications);
    } catch (error: unknown) {
      toast.error(t("recruiter.toast.loadApplicationsError"));
    } finally {
      setLoadingApps(false);
    }
  }, [token, jobs, t]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  // Xử lý Duyệt/Từ chối hồ sơ
  const handleUpdateAppStatus = async (
    jobId: string | number,
    appId: string | number,
    newStatus: RecruiterDecisionStatus,
    options?: {
      rejectionTags?: string[];
      rejectionNote?: string | null;
      isBlind?: boolean;
    },
  ) => {
    if (!token) return;
    setActionId(appId);
    try {
      await recruiterApi.updateApplicationStatus(token, jobId, appId, newStatus, {
        rejectionTags: options?.rejectionTags,
        rejectionNote: options?.rejectionNote,
      });
      if (newStatus === "REJECTED") {
        toast.success(t("sla.rejectionDialog.successToast"));
      } else if (newStatus === "SHORTLISTED" && options?.isBlind) {
        toast.success(t("microTask.review.shortlistSuccessToast"));
      } else {
        toast.success(t("recruiter.toast.updateApplicationStatusSuccess"));
      }
      await Promise.all([loadApplications(), loadSlaStatus()]);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("recruiter.toast.updateApplicationStatusError"));
    } finally {
      setActionId(null);
    }
  };

  const handleConfirmReject = async (payload: {
    rejectionTags: string[];
    rejectionNote: string | null;
  }) => {
    if (!rejectingApp) return;
    setRejectSubmitting(true);
    try {
      await handleUpdateAppStatus(rejectingApp.jobId, rejectingApp.id, "REJECTED", {
        rejectionTags: payload.rejectionTags,
        rejectionNote: payload.rejectionNote,
        isBlind: rejectingApp.isBlind,
      });
      const rejectedId = rejectingApp.id;
      setRejectingApp(null);
      if (reviewingApp && String(reviewingApp.id) === String(rejectedId)) {
        setReviewingApp(null);
      }
    } finally {
      setRejectSubmitting(false);
    }
  };

  const openJobHistory = async (job: RecruiterJob) => {
    if (!token) return;

    setHistoryJob(job);
    setLoadingHistory(true);
    try {
      setJobHistory(await recruiterApi.listJobChangeLogs(token, job.id));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("recruiter.toast.loadHistoryError"));
      setJobHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const getHistoryVersions = (): JobHistoryVersion[] => {
    if (!historyJob) return [];

    const currentData: RecruiterJobSnapshot = {
      title: historyJob.title || "",
      location: historyJob.location || "",
      type: historyJob.type || "",
      salary: historyJob.salary || "",
      currency: historyJob.currency || "",
      mode: historyJob.mode || "",
      experience: historyJob.experience || "",
      applicationDeadline: historyJob.applicationDeadline || "",
      description: historyJob.description || "",
      slaDays: historyJob.slaDays,
      blindModeEnabled: historyJob.blindModeEnabled,
      microTaskTitle: historyJob.microTask?.title,
      microTaskFormat: historyJob.microTask?.taskFormat,
      microTaskCodeLanguage: historyJob.microTask?.codeLanguage ?? undefined,
      microTaskDurationMinutes: historyJob.microTask?.durationMinutes,
      microTaskPrompt: historyJob.microTask?.prompt,
      microTaskStarterCode: historyJob.microTask?.starterCode ?? undefined,
      microTaskFallbackDefenseQuestion: historyJob.microTask?.fallbackDefenseQuestion,
      microTaskEvaluationRubric: historyJob.microTask?.evaluationRubric ?? undefined,
    };

    return [
      {
        id: "current",
        label: t("recruiter.history.currentVersion"),
        data: currentData,
        changedFields: jobHistory[0]?.changedFields || [],
        createdAt: historyJob.updated_at || undefined,
      },
      ...jobHistory.map((log, index) => ({
        id: String(log.id),
        label: t("recruiter.history.versionLabel", { number: index + 1 }),
        data: log.previousData,
        changedFields: jobHistory[index + 1]?.changedFields || log.changedFields,
        createdAt: log.createdAt,
      })),
    ];
  };

  const updateJobHidden = async (job: RecruiterJob, hidden: boolean) => {
    if (!token) return;

    setActionId(job.id);
    try {
      const updatedJob = await recruiterApi.updateJobHidden(token, job.id, hidden);
      setJobs((currentJobs) =>
        currentJobs.map((currentJob) => (String(currentJob.id) === String(updatedJob.id) ? updatedJob : currentJob)),
      );
      toast.success(updatedJob.hidden ? t("recruiter.toast.hideSuccess") : t("recruiter.toast.showSuccess"));
      await loadJobs();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("recruiter.toast.statusError"));
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteJob = async () => {
    if (!jobPendingDelete || !token) return;

    setActionId(jobPendingDelete.id);
    try {
      await recruiterApi.deleteJob(token, jobPendingDelete.id);
      toast.success(t("recruiter.toast.deleteSuccess"));
      setJobPendingDelete(null);
      await loadJobs();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("recruiter.toast.deleteError"));
    } finally {
      setActionId(null);
    }
  };

  const updateSort = <T extends string>(
    key: T,
    setSort: React.Dispatch<React.SetStateAction<{ key: T; direction: SortDirection }>>,
  ) => {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  const renderSortableHeader = <T extends string>(
    key: T,
    label: string,
    sort: { key: T; direction: SortDirection },
    setSort: React.Dispatch<React.SetStateAction<{ key: T; direction: SortDirection }>>,
    className = "",
  ) => {
    const active = sort.key === key;
    const SortIcon = !active ? ArrowUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;

    return (
      <TableHead className={className}>
        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-sm text-left font-medium transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          onClick={() => updateSort(key, setSort)}
        >
          <span>{label}</span>
          <SortIcon className={`h-3.5 w-3.5 ${active ? "text-primary" : "text-muted-foreground"}`} />
        </button>
      </TableHead>
    );
  };

  const renderJobSortableHeader = (key: JobSortKey, label: string, className = "") =>
    renderSortableHeader(key, label, jobSort, setJobSort, className);

  const renderApplicationSortableHeader = (key: ApplicationSortKey, label: string, className = "") =>
    renderSortableHeader(key, label, applicationSort, setApplicationSort, className);

  const renderApplicationActions = (application: CandidateApplication) => {
    const allowed = getAllowedRecruiterTransitions(application);
    const isMaskedBlind = Boolean(application.isBlind && !application.applicantEmail);
    const needsBlindReview = isMaskedBlind && !application.blindReviewViewedAt && application.status !== "SHORTLISTED";

    return (
      <div className="flex flex-wrap justify-center gap-2">
        {allowed.includes("SHORTLISTED") && (
          <ActionIconButton
            icon={Unlock}
            label={t(
              isMaskedBlind ? "microTask.cta.shortlistAndUnmask" : "microTask.cta.shortlist",
            )}
            variantStyle="view"
            disabledTooltip={needsBlindReview ? t("recruiter.applications.viewBlindFirst") : undefined}
            disabled={needsBlindReview || actionId === application.id}
            onClick={() =>
              handleUpdateAppStatus(application.jobId, application.id, "SHORTLISTED", {
                isBlind: application.isBlind,
              })
            }
          />
        )}
        {allowed.includes("ACCEPTED") && (
          <ActionIconButton
            icon={CheckCircle2}
            label={t("recruiter.applications.acceptAction")}
            variantStyle="approve"
            disabledTooltip={needsBlindReview ? t("recruiter.applications.viewBlindFirst") : undefined}
            disabled={needsBlindReview || actionId === application.id}
            onClick={() =>
              handleUpdateAppStatus(application.jobId, application.id, "ACCEPTED", {
                isBlind: application.isBlind,
              })
            }
          />
        )}
        {allowed.includes("REJECTED") && (
          <ActionIconButton
            icon={XCircle}
            label={t("microTask.cta.rejectCandidate")}
            variantStyle="reject"
            disabledTooltip={needsBlindReview ? t("recruiter.applications.viewBlindFirst") : undefined}
            disabled={needsBlindReview || actionId === application.id}
            onClick={() => setRejectingApp(application)}
          />
        )}
      </div>
    );
  };

  const filteringJobTitle = useMemo(() => {
    if (!appFilterJobId) return null;
    const matchedJob = jobs.find((job) => String(job.id) === appFilterJobId);
    if (matchedJob?.title) return matchedJob.title;
    const matchedOverdue = slaStatus?.overdueJobs.find((item) => String(item.jobId) === appFilterJobId);
    return matchedOverdue?.jobTitle ?? `#${appFilterJobId}`;
  }, [appFilterJobId, jobs, slaStatus?.overdueJobs]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isRecruiterRole(user?.role)) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <SanityPageSections routePath="/recruiter" placement="top" />
      <section className="hero-gradient py-6 text-white shadow-sm sm:py-8">
        <div className="container mx-auto max-w-6xl px-3 sm:px-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge variant="outline" className={`mb-3 px-4 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm ${getRoleBadgeDarkClassName(user?.role)}`}>
                {t(`role.${normalizeRoleName(user?.role)}`, { defaultValue: t("recruiter.badge") })}
              </Badge>
              <h1 className="text-2xl font-bold text-white sm:text-3xl">{uiText("recruiter.title", t("recruiter.title"))}</h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-blue-100/90">{t("recruiter.description")}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2 border-white/30 bg-white text-slate-900 shadow-sm hover:border-primary hover:bg-white hover:text-primary sm:w-auto"
              onClick={() => {
                loadJobs();
                loadSlaStatus();
              }}
              disabled={loadingJobs || loadingSlaStatus}
            >
              {loadingJobs || loadingSlaStatus ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {t("common.refresh")}
            </Button>
          </div>
        </div>
      </section>
      <SanityPageSections routePath="/recruiter" placement="afterHero" />

      <section className="container mx-auto max-w-6xl space-y-5 px-3 py-5 sm:space-y-6 sm:px-4 sm:py-8">
        {/* Hiring Studio Launchpad Card */}
        <Card className="overflow-hidden border-blue-200 bg-white shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="inline-flex items-center gap-1.5 border border-blue-200 bg-blue-50 text-primary-dark">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t("hiringStudio.launchpadBadge")}
                  </Badge>
                  {isPartner ? (
                    <Badge className="inline-flex items-center gap-1 border border-emerald-200 bg-emerald-50 text-emerald-700">
                      <Building2 className="h-3.5 w-3.5" />
                      {t("partnerPerks.unlimitedJobsBadge")}
                    </Badge>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate("/purchase")}
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-[#E7B008]/20 px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-[#E7B008]/30"
                    >
                      {t("partnerPerks.freeJobsQuotaBadge", { count: visibleJobs.length, max: 3 })}
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
                    <Wand2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    {t("hiringStudio.launchpadTitle")}
                  </h2>
                  <p className="max-w-2xl text-sm text-slate-600">
                    {t("hiringStudio.launchpadDesc")}
                  </p>
                </div>
                {!loadingCompanyProfile && !companyProfile && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs text-slate-900">
                    <span className="flex items-center gap-1.5 font-medium">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                      {t("recruiter.form.companyProfileRequired")}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 w-auto border-amber-400 bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-amber-100"
                      onClick={() => navigate("/recruiter-verification")}
                    >
                      {t("recruiter.setupCompanyCta")}
                    </Button>
                  </div>
                )}
                {slaStatus?.postingBlockedBySla && (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                    <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t("sla.recruiterBanner.postingLockedHint")}
                  </p>
                )}
              </div>

              <div className="shrink-0">
                <Button
                  type="button"
                  size="lg"
                  className="w-full bg-[#2463EB] text-white hover:bg-[#0F3EA3] lg:w-auto"
                  disabled={loadingCompanyProfile || !companyProfile || Boolean(slaStatus?.postingBlockedBySla)}
                  onClick={() => navigate("/recruiter/studio")}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {t("hiringStudio.launchpadCta")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 text-xs font-medium text-slate-700 sm:grid-cols-2 lg:grid-cols-3">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                {t("hiringStudio.launchpadFeature1")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
                {t("hiringStudio.launchpadFeature2")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2">
                <Eye className="h-3.5 w-3.5 shrink-0 text-primary" />
                {t("hiringStudio.launchpadFeature3")}
              </span>
            </div>
          </CardContent>
        </Card>

        <div ref={slaBannerRef}>
          <RecruiterSlaBanner
            slaStatus={slaStatus}
            loading={loadingSlaStatus}
            onViewOverdueJob={(jobId) => {
              setAppFilterJobId(String(jobId));
              setAppFilterStatus("OVERDUE");
              setIsApplicationsOpen(true);
              window.requestAnimationFrame(() => scrollToElement(applicationsRef));
            }}
            onViewAllOverdue={() => {
              setAppFilterJobId(null);
              setAppFilterStatus("OVERDUE");
              setIsApplicationsOpen(true);
              window.requestAnimationFrame(() => scrollToElement(applicationsRef));
            }}
          />
        </div>

        {/* Thống kê */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{uiText("recruiter.stats.jobStatsTitle", t("recruiter.stats.jobStatsTitle"))}</h2>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 md:gap-4">
          <Card
            className="cursor-pointer transition hover:shadow-md"
            onClick={() => { setJobFilterStatus("ALL"); scrollToElement(jobListRef); }}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("recruiter.stats.total", t("recruiter.stats.total"))}</CardTitle>
              <Briefcase className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{jobs.length}</div>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer transition hover:shadow-md"
            onClick={() => { setJobFilterStatus("VISIBLE"); scrollToElement(jobListRef); }}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("recruiter.stats.visible", t("recruiter.stats.visible"))}</CardTitle>
              <Eye className="h-5 w-5 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{visibleJobs.length}</div>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer transition hover:shadow-md"
            onClick={() => { setJobFilterStatus("HIDDEN"); scrollToElement(jobListRef); }}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("recruiter.stats.hidden", t("recruiter.stats.hidden"))}</CardTitle>
              <EyeOff className="h-5 w-5 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{hiddenJobs.length}</div>
            </CardContent>
          </Card>
          </div>
        </div>

        <div ref={jobListRef}>
          <Card>
            <CardHeader className="p-0">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 rounded-t-lg p-6 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              onClick={() => setIsJobListOpen((current) => !current)}
              aria-expanded={isJobListOpen}
            >
              <CardTitle className="flex items-center gap-2 text-xl">
                <Building2 className="h-5 w-5 text-primary" />
                {t("recruiter.jobs.title")}
              </CardTitle>
              <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isJobListOpen ? "rotate-180" : ""}`} />
            </button>
          </CardHeader>
          {isJobListOpen && (
          <CardContent>
            {loadingJobs ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <>
                {jobs.length > 0 && (
                  <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-end border-b pb-4">
                    <div className="flex flex-1 items-center gap-2 max-w-md">
                      <div className="relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          placeholder={t("recruiter.jobs.searchPlaceholder")}
                          value={jobSearch}
                          onChange={(e) => setJobSearch(e.target.value)}
                          className="pl-9 h-10 bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Select value={jobFilterStatus} onValueChange={setJobFilterStatus}>
                        <SelectTrigger id="job-filter-status" className="w-full sm:w-40 h-10 bg-white">
                          <SelectValue placeholder={t("recruiter.jobs.status")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">{t("recruiter.jobs.allStatuses")}</SelectItem>
                          <SelectItem value="PENDING">{t("recruiter.status.PENDING")}</SelectItem>
                          <SelectItem value="APPROVED">{t("recruiter.status.APPROVED")}</SelectItem>
                          <SelectItem value="REJECTED">{t("recruiter.status.REJECTED")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={jobFilterVisibility} onValueChange={setJobFilterVisibility}>
                        <SelectTrigger id="job-filter-visibility" className="w-full sm:w-40 h-10 bg-white">
                          <SelectValue placeholder={t("admin.jobs.filters.hidden")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">{t("admin.jobs.filters.allVisibility")}</SelectItem>
                          <SelectItem value="VISIBLE">{t("admin.jobs.filters.visibleOnly")}</SelectItem>
                          <SelectItem value="HIDDEN">{t("admin.jobs.filters.hiddenOnly")}</SelectItem>
                          <SelectItem value="TRASH">{t("admin.jobs.trashTab")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div className="relative w-full sm:w-36">
                          <Input
                            ref={jobCreatedDateRef}
                            id="job-filter-created-at"
                            type="date"
                            value={jobFilterCreatedAt}
                            onChange={(e) => setJobFilterCreatedAt(e.target.value)}
                            className="h-10 w-full bg-white pr-9 text-sm [&::-webkit-calendar-picker-indicator]:hidden"
                            aria-label={t("recruiter.jobs.createdAt")}
                          />
                          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-black dark:text-foreground" aria-label={t("recruiter.jobs.createdAt")} onClick={() => { const input = jobCreatedDateRef.current; if (input?.showPicker) input.showPicker(); else input?.focus(); }}><CalendarDays className="h-4 w-4" aria-hidden="true" /></button>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>{t("recruiter.jobs.createdAt")}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                      <TooltipTrigger asChild>
                      <div className="relative w-full sm:w-36">
                        <Input
                          ref={jobDeadlineDateRef}
                          id="job-filter-deadline"
                          type="date"
                          value={jobFilterDeadline}
                          onChange={(e) => setJobFilterDeadline(e.target.value)}
                          className="h-10 w-full bg-white pr-9 text-sm [&::-webkit-calendar-picker-indicator]:hidden"
                          aria-label={t("recruiter.jobs.applicationDeadline")}
                        />
                        <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-black dark:text-foreground" aria-label={t("recruiter.jobs.applicationDeadline")} onClick={() => { const input = jobDeadlineDateRef.current; if (input?.showPicker) input.showPicker(); else input?.focus(); }}><Hourglass className="h-4 w-4" aria-hidden="true" /></button>
                      </div>
                      </TooltipTrigger>
                      <TooltipContent>{t("recruiter.jobs.applicationDeadline")}</TooltipContent>
                      </Tooltip>
                      <Button
                        type="button"
                        variant="cta"
                        onClick={() => {
                          setJobSearch("");
                          setJobFilterStatus("ALL");
                          setJobFilterVisibility("ALL");
                          setJobFilterCreatedAt("");
                          setJobFilterDeadline("");
                        }}
                        className="w-auto"
                        disabled={
                          !jobSearch &&
                          jobFilterStatus === "ALL" &&
                          jobFilterVisibility === "ALL" &&
                          !jobFilterCreatedAt &&
                          !jobFilterDeadline
                        }
                      >
                        <RotateCcw className="h-4 w-4 mr-2" />
                        {t("jobs.filters.reset")}
                      </Button>
                    </div>
                  </div>
                )}

                {jobs.length === 0 ? (
                  <EmptyStateMessage>{t("recruiter.jobs.empty")}</EmptyStateMessage>
                ) : filteredJobs.length === 0 ? (
                  <EmptyStateMessage>{t("jobs.page.emptyDescription")}</EmptyStateMessage>
                ) : (
                  <>
                  <Table>
                <TableHeader>
                  <TableRow>
                    {renderJobSortableHeader("title", t("recruiter.form.jobTitle"))}
                    {renderJobSortableHeader("type", t("recruiter.form.type"))}
                    {showingTrashedJobs ? (
                      <TableHead className="text-center">{t("admin.jobs.deletedDate")}</TableHead>
                    ) : (
                      renderJobSortableHeader("applicationDeadline", t("recruiter.jobs.applicationDeadline"), "text-center")
                    )}
                    {renderJobSortableHeader("status", t("recruiter.jobs.status"))}
                    {renderJobSortableHeader("createdAt", t("recruiter.jobs.createdAt"))}
                    <TableHead className="text-center">{t("common.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedJobs.items.map((job) => {
                    const status = normalizeStatus(job.status);
                    const hidden = isHiddenJob(job);
                    const deleted = isDeletedJob(job);

                    return (
                      <TableRow
                        key={job.id}
                        className={`${deleted ? "" : "cursor-pointer"} hover:bg-slate-50/50`}
                        onClick={() => {
                          if (!deleted) navigate(`/jobs/${job.id}`);
                        }}
                      >
                        <TableCell className="max-w-[240px]">
                          <div className="truncate font-semibold text-slate-900" title={job.title || ""}>{job.title || "-"}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {resolveEffectiveScreeningMode(job.blindScreeningMode, job.blindModeEnabled) !== "STANDARD_CV" && (
                              <BlindModeBadge
                                variant="compact"
                                screeningMode={resolveEffectiveScreeningMode(job.blindScreeningMode, job.blindModeEnabled)}
                                durationMinutes={job.microTask?.durationMinutes}
                              />
                            )}
                            <SlaCommitmentBadge days={job.slaDays ?? 7} />
                          </div>
                        </TableCell>
                        <TableCell className="text-slate-700 max-w-[150px] truncate" title={job.type || ""}>{job.type || "-"}</TableCell>
                        <TableCell className="text-center">
                          {showingTrashedJobs ? formatDateTime(job.deleted_at, i18n.resolvedLanguage) : formatDateOnly(job.applicationDeadline, i18n.resolvedLanguage)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getReviewStatusBadgeClassName(job.status)}>
                            {t(`recruiter.status.${status}`, { defaultValue: status })}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-slate-500 text-xs">{formatDateTime(job.created_at, i18n.resolvedLanguage)}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap justify-center gap-2">
                            {deleted ? (
                              <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">
                                {t("admin.jobs.trashTab")}
                              </Badge>
                            ) : (
                              <>
                                {hidden ? (
                                  <ActionIconButton
                                    icon={Eye}
                                    label={t("recruiter.jobs.show")}
                                    variantStyle="show"
                                    disabled={actionId === job.id}
                                    onClick={(e) => { e.stopPropagation(); updateJobHidden(job, false); }}
                                  />
                                ) : (
                                  <ActionIconButton
                                    icon={EyeOff}
                                    label={t("recruiter.jobs.hide")}
                                    variantStyle="hide"
                                    disabled={actionId === job.id}
                                    onClick={(e) => { e.stopPropagation(); updateJobHidden(job, true); }}
                                  />
                                )}
                                <ActionIconButton
                                  icon={Pencil}
                                  label={t("recruiter.jobs.edit")}
                                  variantStyle="show"
                                  disabled={actionId === job.id}
                                  onClick={(e) => { e.stopPropagation(); navigate(`/recruiter/studio/${job.id}`); }}
                                />
                                <ActionIconButton
                                  icon={History}
                                  label={t("recruiter.jobs.history")}
                                  variantStyle="hide"
                                  disabled={actionId === job.id}
                                  onClick={(e) => { e.stopPropagation(); openJobHistory(job); }}
                                />
                                <ActionIconButton
                                  icon={Trash2}
                                  label={t("admin.jobs.moveToTrash")}
                                  variantStyle="delete"
                                  disabled={actionId === job.id}
                                  onClick={(e) => { e.stopPropagation(); setJobPendingDelete(job); }}
                                />
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <PaginationControls
                page={paginatedJobs.page}
                totalPages={paginatedJobs.totalPages}
                onPageChange={setJobPage}
                pageSize={jobPageSize}
                onPageSizeChange={setJobPageSize}
              />
                  </>
                )}
              </>
            )}
          </CardContent>
          )}
        </Card>
      </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{uiText("recruiter.stats.applicantStatsTitle", t("recruiter.stats.applicantStatsTitle"))}</h2>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 md:gap-4">
          <Card
            className="cursor-pointer transition hover:shadow-md"
            onClick={() => { setAppFilterStatus("ALL"); scrollToElement(applicationsRef); }}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("recruiter.stats.totalApplicants", t("recruiter.stats.totalApplicants"))}</CardTitle>
              <Users className="h-5 w-5 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{applications.length}</div>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer transition hover:shadow-md"
            onClick={() => { setAppFilterStatus("ACCEPTED"); scrollToElement(applicationsRef); }}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("recruiter.stats.acceptedApplicants", t("recruiter.stats.acceptedApplicants"))}</CardTitle>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{acceptedApplications.length}</div>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer transition hover:shadow-md"
            onClick={() => { setAppFilterStatus("REJECTED"); scrollToElement(applicationsRef); }}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("recruiter.stats.rejectedApplicants", t("recruiter.stats.rejectedApplicants"))}</CardTitle>
              <XCircle className="h-5 w-5 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{rejectedApplications.length}</div>
            </CardContent>
          </Card>
          </div>
        </div>

      <div ref={applicationsRef}>
        <Card>
          <CardHeader className="p-0">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 rounded-t-lg p-6 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              onClick={() => setIsApplicationsOpen((current) => !current)}
              aria-expanded={isApplicationsOpen}
            >
              <CardTitle className="flex items-center gap-2 text-xl">
              <Users className="h-5 w-5 text-primary" />
              {t("recruiter.applications.title")}
              </CardTitle>
              <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isApplicationsOpen ? "rotate-180" : ""}`} />
            </button>
          </CardHeader>
          {isApplicationsOpen && (
          <CardContent>
            {loadingApps ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <>
                {applications.length > 0 && (
                  <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-end border-b pb-4">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <div className="relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          placeholder={t("recruiter.applications.searchPlaceholder")}
                          value={appSearch}
                          onChange={(e) => setAppSearch(e.target.value)}
                          className="pl-9 h-10 bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {appFilterJobId && filteringJobTitle && (
                        <Badge
                          variant="outline"
                          className="flex h-10 items-center gap-1.5 border-[#2463EB]/30 bg-[#2463EB]/10 px-3 text-xs font-medium text-primary-dark"
                        >
                          <span className="max-w-[180px] truncate">
                            {t("sla.recruiterBanner.filteringByJob", { title: filteringJobTitle })}
                          </span>
                          <button
                            type="button"
                            className="rounded-full p-0.5 hover:bg-[#2463EB]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2463EB]"
                            aria-label={t("sla.recruiterBanner.clearJobFilter")}
                            onClick={() => setAppFilterJobId(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </Badge>
                      )}
                      <Select value={appFilterStatus} onValueChange={setAppFilterStatus}>
                        <SelectTrigger id="app-filter-status" className="w-full sm:w-44 h-10 bg-white">
                          <SelectValue placeholder={t("common.status")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">{t("recruiter.applications.allStatuses")}</SelectItem>
                          <SelectItem value="PENDING">{t("recruiter.applications.statuses.PENDING")}</SelectItem>
                          <SelectItem value="BLIND_REVIEW">{t("recruiter.applications.statuses.BLIND_REVIEW")}</SelectItem>
                          <SelectItem value="OVERDUE">{t("recruiter.applications.statuses.OVERDUE")}</SelectItem>
                          <SelectItem value="SHORTLISTED">{t("recruiter.applications.statuses.SHORTLISTED")}</SelectItem>
                          <SelectItem value="ACCEPTED">{t("recruiter.applications.statuses.APPROVED")}</SelectItem>
                          <SelectItem value="REJECTED">{t("recruiter.applications.statuses.REJECTED")}</SelectItem>
                          <SelectItem value="EXPIRED_NO_RESPONSE">{t("recruiter.applications.statuses.EXPIRED_NO_RESPONSE")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Input
                        id="app-filter-applied-at"
                        type="date"
                        value={appFilterAppliedAt}
                        onChange={(e) => setAppFilterAppliedAt(e.target.value)}
                        className="w-full sm:w-40 h-10 bg-white"
                        aria-label={t("recruiter.applications.appliedAt")}
                      />
                      <Button
                        type="button"
                        variant="cta"
                        onClick={() => {
                          setAppSearch("");
                          setAppFilterStatus("ALL");
                          setAppFilterAppliedAt("");
                          setAppFilterJobId(null);
                        }}
                        className="w-auto"
                        disabled={!appSearch && appFilterStatus === "ALL" && !appFilterAppliedAt && !appFilterJobId}
                      >
                        <RotateCcw className="h-4 w-4" />
                        {t("jobs.filters.reset")}
                      </Button>
                    </div>
                  </div>
                )}

                {applications.length === 0 ? (
                  <EmptyStateMessage>{t("recruiter.applications.empty")}</EmptyStateMessage>
                ) : filteredApplications.length === 0 ? (
                  <EmptyStateMessage>{t("jobs.page.emptyDescription")}</EmptyStateMessage>
                ) : (
                  <>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <span className="text-slate-600">
                      {compareSelection && compareSelection.appIds.length > 0
                        ? t("partnerPerks.compareSelectedCount", { count: compareSelection.appIds.length })
                        : t("partnerPerks.compareSelectHint")}
                    </span>
                    <div className="flex items-center gap-2">
                      {compareSelection && compareSelection.appIds.length > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 w-auto px-3 text-xs text-red-700 hover:bg-red-600 hover:text-white"
                          onClick={() => setCompareSelection(null)}
                        >
                          {t("common.cancel")}
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant={isPartner ? "default" : "outline"}
                        disabled={!compareSelection || compareSelection.appIds.length < 2}
                        className={
                          isPartner
                            ? "h-8 w-auto bg-[#2463EB] px-3.5 text-xs text-white hover:bg-[#0F3EA3]"
                            : "h-8 w-auto border-[#2463EB]/30 bg-white px-3.5 text-xs text-primary-dark"
                        }
                        onClick={() => {
                          if (!isPartner) {
                            toast.info(t("partnerPerks.partnerOnlyToast"));
                            navigate("/purchase");
                            return;
                          }
                          setCompareDialogOpen(true);
                        }}
                      >
                        {isPartner ? (
                          <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {t("partnerPerks.compareButtonCta")}
                      </Button>
                    </div>
                  </div>
                  <Table className="min-w-[900px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10 text-center">#</TableHead>
                    {renderApplicationSortableHeader("applicant", t("recruiter.applications.applicant"))}
                    {renderApplicationSortableHeader("jobTitle", t("recruiter.applications.jobTitle"))}
                    <TableHead>{t("profile.cv_title")}</TableHead>
                    {renderApplicationSortableHeader("status", t("common.status"))}
                    {renderApplicationSortableHeader("appliedAt", t("recruiter.applications.appliedAt"))}
                    <TableHead className="text-center">{t("common.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedApplications.items.map((app) => {
                    const isMaskedBlind = Boolean(app.isBlind && !app.applicantEmail);
                    const needsBlindReview = isMaskedBlind && !app.blindReviewViewedAt && app.status !== "SHORTLISTED";
                    const useCockpit = Boolean(
                      app.hasBlindCv ||
                        app.vivaSummary ||
                        (app.blindScreeningMode &&
                          app.blindScreeningMode !== "MICRO_TASK" &&
                          app.blindScreeningMode !== "STANDARD_CV"),
                    );
                    const hasMicroTaskSubmission = Boolean(!useCockpit && (app.isBlind || app.microTaskSummary));
                    const authLevel = app.microTaskSummary?.authenticityLevel;
                    const AuthIcon =
                      authLevel === "HIGH"
                        ? ShieldCheck
                        : authLevel === "LOW"
                          ? ShieldAlert
                          : AlertTriangle;
                    const showSlaChip =
                      Boolean(app.slaDeadlineAt) &&
                      (app.status === "PENDING" ||
                        app.status === "REVIEWED" ||
                        app.status === "BLIND_REVIEW" ||
                        app.status === "OVERDUE");
                    const slaInfo = showSlaChip ? getSlaRemainingInfo(app.slaDeadlineAt) : null;

                    const appIdNum = Number(app.id);
                    const jobIdNum = Number(app.jobId);
                    const isSelectedForCompare =
                      compareSelection?.jobId === jobIdNum &&
                      compareSelection.appIds.includes(appIdNum);
                    const toggleCompareSelect = () => {
                      setCompareSelection((prev) => {
                        if (!prev || prev.jobId !== jobIdNum) {
                          return { jobId: jobIdNum, appIds: [appIdNum] };
                        }
                        if (prev.appIds.includes(appIdNum)) {
                          const nextIds = prev.appIds.filter((id) => id !== appIdNum);
                          return nextIds.length > 0 ? { jobId: jobIdNum, appIds: nextIds } : null;
                        }
                        if (prev.appIds.length >= 3) {
                          toast.info(t("partnerPerks.compareMaxThree"));
                          return prev;
                        }
                        return { jobId: jobIdNum, appIds: [...prev.appIds, appIdNum] };
                      });
                    };

                    return (
                      <TableRow key={app.id}>
                        <TableCell className="w-10 text-center">
                          <input
                            type="checkbox"
                            checked={isSelectedForCompare}
                            disabled={needsBlindReview}
                            onChange={toggleCompareSelect}
                            aria-label={needsBlindReview ? t("recruiter.applications.viewBlindFirst") : t("partnerPerks.compareSelectRow")}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-primary focus:ring-[#2463EB] disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </TableCell>
                        <TableCell className="max-w-[220px]">
                          {isMaskedBlind ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5 font-mono text-sm font-semibold text-primary-dark">
                                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">
                                  {app.anonymousCode || t("microTask.review.anonymousCandidateLabel")}
                                </span>
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {t("blindMode.badge.identityMasked")}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="flex items-center gap-1.5 font-medium">
                                <span className="truncate" title={app.applicantName || undefined}>
                                  {app.applicantName || t("recruiter.applications.applicant")}
                                </span>
                                {app.anonymousCode && (
                                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                                    {app.anonymousCode}
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-xs text-muted-foreground" title={app.applicantEmail || undefined}>
                                {app.applicantEmail || t("common.emptyValue")}
                              </div>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate" title={app.jobTitle}>
                          {app.jobTitle}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1.5">
                            {useCockpit && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 w-auto border-[#2463EB]/30 bg-white px-3 text-xs font-medium text-primary-dark hover:border-primary hover:bg-primary hover:text-white"
                                onClick={() => setCockpitApp(app)}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                {t("cockpit.openCockpitCta")}
                              </Button>
                            )}
                            {hasMicroTaskSubmission && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 w-auto border-[#2463EB]/30 bg-white px-3 text-xs font-medium text-primary-dark hover:border-primary hover:bg-primary hover:text-white"
                                onClick={() => setReviewingApp(app)}
                              >
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                {t("microTask.cta.reviewSubmission")}
                              </Button>
                            )}
                            {!useCockpit && !hasMicroTaskSubmission && !isMaskedBlind && app.appliedCvUrl ? (
                              <Button type="button" size="sm" variant="outline" className="h-8 w-auto border-[#2463EB]/30 bg-white px-3 text-xs font-medium text-primary-dark hover:border-primary hover:bg-primary hover:text-white" onClick={() => setStandardCvApp(app)}>
                                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                {t("cockpit.openCockpitCta")}
                              </Button>
                            ) : !useCockpit && !hasMicroTaskSubmission ? (
                              <span className="text-xs text-muted-foreground">{t("common.emptyValue")}</span>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1.5">
                            <Badge variant="outline" className={getReviewStatusBadgeClassName(app.status)}>
                              {t(`recruiter.applications.statuses.${getReviewStatusTranslationKey(app.status)}`)}
                            </Badge>
                            {app.vivaSummary && (
                              <Badge
                                variant="outline"
                                className="border-emerald-200 bg-emerald-50 text-[11px] font-medium text-emerald-700"
                              >
                                <Award className="mr-1 h-3 w-3" aria-hidden="true" />
                                Viva {app.vivaSummary.authenticityScore != null ? `${app.vivaSummary.authenticityScore}/100` : "—"}
                              </Badge>
                            )}
                            {authLevel && (
                              <Badge
                                variant="outline"
                                className={`text-[11px] ${getAuthenticityBadgeClassName(authLevel)}`}
                              >
                                <AuthIcon className="mr-1 h-3 w-3" aria-hidden="true" />
                                {t(getAuthenticityLabelKey(authLevel))}
                              </Badge>
                            )}
                            {slaInfo && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                  slaInfo.isOverdue
                                    ? "border-red-200 bg-red-50 text-red-700"
                                    : "border-amber-200 bg-amber-50 text-amber-800"
                                }`}
                              >
                                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {slaInfo.isOverdue
                                  ? t("sla.countdown.overdueBy")
                                  : slaInfo.isDueSoon
                                    ? t("sla.countdown.dueSoon", { hours: slaInfo.hoursRemaining })
                                    : slaInfo.hoursRemaining < 24
                                      ? t("sla.countdown.remainingHours", { hours: slaInfo.hoursRemaining })
                                      : t("sla.countdown.remainingDays", { days: slaInfo.daysRemaining })}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-slate-500 text-xs">
                          {app.appliedAt && !Number.isNaN(new Date(app.appliedAt).getTime()) ? (
                            <time dateTime={app.appliedAt} className="flex flex-col whitespace-nowrap leading-5">
                              <span>{new Date(app.appliedAt).toLocaleDateString(getAppLocale(i18n.resolvedLanguage))}</span>
                              <span>{new Date(app.appliedAt).toLocaleTimeString(getAppLocale(i18n.resolvedLanguage))}</span>
                            </time>
                          ) : formatDateTime(app.appliedAt, i18n.resolvedLanguage)}
                        </TableCell>
                        <TableCell>{renderApplicationActions(app)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <PaginationControls
                page={paginatedApplications.page}
                totalPages={paginatedApplications.totalPages}
                onPageChange={setApplicationPage}
                pageSize={applicationPageSize}
                onPageSizeChange={setApplicationPageSize}
              />
                  </>
                )}
              </>
            )}
          </CardContent>
          )}
        </Card>
      </div>
      </section>

      <AlertDialog open={Boolean(historyJob)} onOpenChange={(open) => !open && setHistoryJob(null)}>
        <AlertDialogContent className="max-w-5xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("recruiter.history.dialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {historyJob?.title || "-"} {t("recruiter.history.dialogDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {loadingHistory ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : jobHistory.length === 0 ? (
            <EmptyStateMessage className="rounded-md border border-dashed py-8">
              {t("recruiter.history.empty")}
            </EmptyStateMessage>
          ) : (
            <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-2">
              {getHistoryVersions().map((version) => (
                <div key={version.id} className="rounded-lg border bg-white p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="font-semibold text-slate-950">{version.label}</div>
                    <div className="text-xs text-muted-foreground">{formatDateTime(version.createdAt, i18n.resolvedLanguage)}</div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {[
                      ...JOB_SNAPSHOT_FIELDS,
                      ...MICRO_TASK_SNAPSHOT_FIELDS.filter(
                        (field) =>
                          version.changedFields.includes(field) ||
                          (version.data[field] !== undefined &&
                            version.data[field] !== null &&
                            String(version.data[field]).trim() !== ""),
                      ),
                    ].map((field) => {
                      const changed = version.changedFields.includes(field);
                      const rawValue = version.data[field];
                      const displayValue =
                        typeof rawValue === "boolean"
                          ? rawValue
                            ? t("common.yes")
                            : t("common.no")
                          : rawValue !== undefined && rawValue !== null && String(rawValue) !== ""
                            ? String(rawValue)
                            : "-";
                      const fullWidth =
                        field === "description" ||
                        field === "microTaskPrompt" ||
                        field === "microTaskStarterCode" ||
                        field === "microTaskFallbackDefenseQuestion" ||
                        field === "microTaskEvaluationRubric";
                      return (
                        <div
                          key={field}
                          className={`rounded-md border p-3 text-sm transition-colors ${
                            changed ? "border-orange-300 bg-orange-50 text-orange-950" : "border-slate-200 bg-slate-50 text-slate-700"
                          } ${fullWidth ? "md:col-span-2" : ""}`}
                        >
                          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{field}</div>
                          <div className="whitespace-pre-wrap break-words">{displayValue}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.close")}</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(jobPendingDelete)} onOpenChange={(open) => !open && setJobPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("recruiter.deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("recruiter.deleteDialog.description", { title: jobPendingDelete?.title || "-" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionId === jobPendingDelete?.id}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive-dark"
              disabled={actionId === jobPendingDelete?.id}
              onClick={handleDeleteJob}
            >
              {actionId === jobPendingDelete?.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              {t("recruiter.deleteDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={Boolean(standardCvApp)} onOpenChange={(open) => { if (!open) setStandardCvApp(null); }}>
        <DialogContent className="max-w-lg" onOpenAutoFocus={(event) => { event.preventDefault(); standardCvTitleRef.current?.focus(); }}>
          <DialogHeader className="pr-8">
            <DialogTitle ref={standardCvTitleRef} tabIndex={-1} className="outline-none">{t("cockpit.openCockpitCta")}</DialogTitle>
            <DialogDescription>{standardCvApp?.jobTitle || "—"}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="break-words font-medium">{standardCvApp?.applicantName || standardCvApp?.applicantEmail || t("recruiter.applications.applicant")}</p>
            {standardCvApp?.appliedCvUrl && <Button asChild variant="outline"><a href={standardCvApp.appliedCvUrl} target="_blank" rel="noopener noreferrer"><FileText className="h-4 w-4" aria-hidden="true" />{t("cockpit.openOriginalCv")}</a></Button>}
          </div>
        </DialogContent>
      </Dialog>
      {token && (
        <BlindSubmissionReviewDialog
          open={Boolean(reviewingApp)}
          token={token}
          application={reviewingApp}
          actionBusy={Boolean(reviewingApp && actionId === reviewingApp.id)}
          onOpenChange={(open) => {
            if (!open) setReviewingApp(null);
          }}
          onShortlist={async (app) => {
            await handleUpdateAppStatus(app.jobId, app.id, "SHORTLISTED", { isBlind: app.isBlind });
          }}
          onAccept={async (app) => {
            await handleUpdateAppStatus(app.jobId, app.id, "ACCEPTED", { isBlind: app.isBlind });
          }}
          onRequestReject={(app) => setRejectingApp(app)}
          onBlindReviewViewed={markApplicationViewed}
        />
      )}

      {token && (
        <BlindAssessmentCockpitDialog
          open={Boolean(cockpitApp)}
          onOpenChange={(open) => {
            if (!open) setCockpitApp(null);
          }}
          token={token}
          jobId={cockpitApp ? Number(cockpitApp.jobId) : null}
          applicationId={cockpitApp ? Number(cockpitApp.id) : null}
          alreadyViewed={Boolean(cockpitApp?.blindReviewViewedAt)}
          onStatusUpdated={() => {
            void Promise.all([loadApplications(), loadSlaStatus()]);
          }}
          onRequestReject={(appId) => {
            const matched = applications.find((item) => Number(item.id) === appId) ?? cockpitApp;
            if (matched) setRejectingApp(matched);
          }}
          onBlindReviewViewed={markApplicationViewed}
        />
      )}

      {token && (
        <BlindCandidateCompareDialog
          open={compareDialogOpen}
          onOpenChange={setCompareDialogOpen}
          token={token}
          jobId={compareSelection?.jobId ?? null}
          applicationIds={compareSelection?.appIds ?? []}
        />
      )}

      <RejectionFeedbackDialog
        open={Boolean(rejectingApp)}
        application={rejectingApp}
        submitting={rejectSubmitting}
        onOpenChange={(open) => {
          if (!open) setRejectingApp(null);
        }}
        onConfirm={handleConfirmReject}
      />

      <SanityPageSections routePath="/recruiter" placement="bottom" />
    </main>
  );
};

export default RecruiterDashboard;
