import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Moderation } from "@/features/network/Moderation";
import { useNetwork } from "@/features/network/hooks";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  ClipboardList,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  FileText,
  Flag,
  Image,
  Loader2,
  Mail,
  Palette,
  PanelTop,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Users,
  UserCog,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { adminApi, isApiError, moderatorApi, recruiterApi, type AdminJobPost, type AdminUser, type AuditAction, type AuditLog, type AuditTargetType, type RecruiterApplication } from "@/lib/api";
import { isAdminRole, USER_ROLES, type UserRole } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { ScreeningModeFilter, type ScreeningModeFilterValue } from "@/components/jobs/ScreeningModeFilter";
import { BlindModeBadge } from "@/components/jobs/BlindModeBadge";
import { SlaCommitmentBadge } from "@/components/jobs/SlaCommitmentBadge";
import { resolveEffectiveScreeningMode } from "@/api/blindPassport";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CollapsibleCardHeader } from "@/components/ui/collapsible-card-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { getReviewStatusBadgeClassName, getRoleBadgeClassName, getRoleBadgeDarkClassName, normalizeRoleName } from "@/lib/dashboardStyles";
import { getSafePage, paginateItems } from "@/lib/pagination";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { SafeMarkdownPreview } from "@/features/microtask/MicroTaskEditorPanel";
import {
  defaultManagedSiteConfig,
  loadManagedSiteConfig,
  type ManagedSiteConfig,
} from "@/lib/siteConfig";
import {
  WORK_MODE_OPTIONS,
  JOB_TYPE_OPTIONS,
  formatSalaryRangeLabel,
  defaultJobFilterOptions
} from "@/components/jobs/jobFilterConfig";
import { SanityPageSections } from "@/components/sanity/SanityPageSections";
import { useSanityManagedInterface } from "@/lib/sanityInterfaceText";
import {
  compareNullable,
  formatDateTime,
  getAppLocale,
  getErrorMessage,
  getTimeValue,
  parseJsonValue,
} from "@/lib/formatters";
import { AdminEmailFormatPanel } from "@/features/admin/AdminEmailFormatPanel";
import { AdminLoadingScreenPanel } from "@/features/admin/AdminLoadingScreenPanel";
import { AdminAuditLogsPanel } from "@/features/admin/AdminAuditLogsPanel";
import { AdminSlaConfigPanel } from "@/features/admin/AdminSlaConfigPanel";

type AdminSection = "users" | "jobs" | "community-reports" | "employer-requests" | "audit-logs" | "email-format" | "loading-screen" | "sla-config";
type JobStatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";
type JobHiddenFilter = "ALL" | "HIDDEN" | "VISIBLE" | "TRASH";
type JobDeleteMode = "trash" | "permanent";
type UserSortKey = "email" | "fullName" | "role" | "status";
type JobSortKey = "title" | "company" | "recruiter" | "createdAt" | "deletedAt" | "status" | "hidden";
type SortDirection = "asc" | "desc";
type UserRoleFilter = "ALL" | UserRole;
type UserStatusFilter = "ALL" | "ACTIVE" | "RESTRICTED";

const isTrashedJob = (job: AdminJobPost) => Boolean(job.deletedAt);

const normalizeJobStatus = (status?: string | null) => status?.trim().toUpperCase() || "PENDING";

const getPrimaryCvUrl = (user: AdminUser) => {
  const primaryCv = user.cvList?.find((cv) => cv.isDefault) ?? user.cvList?.[0];
  return primaryCv?.url;
};

const roleOptions = Object.values(USER_ROLES);
const assignableRoleOptions = roleOptions.filter((role) => role !== USER_ROLES.ADMIN);

const getUserRolePriority = (role?: string | null) => {
  switch (normalizeRoleName(role)) {
    case USER_ROLES.ADMIN:
      return 0;
    case USER_ROLES.MODERATOR:
      return 1;
    case USER_ROLES.RECRUITER:
      return 2;
    case USER_ROLES.CANDIDATE:
      return 3;
    default:
      return 4;
  }
};
const normalizeRequestStatus = (status?: string | null) => status?.trim().toUpperCase();

const isRestrictedUser = (user: AdminUser) =>
  Boolean(
    user.restricted ||
    user.isRestricted ||
    user.status?.toUpperCase() === "RESTRICTED" ||
    user.status?.toUpperCase() === "BLOCKED",
  );

const getAccountStatusBadgeClassName = (restricted: boolean) =>
  restricted
    ? "whitespace-nowrap border-red-200 bg-red-50 text-red-700"
    : "whitespace-nowrap border-emerald-200 bg-emerald-50 text-emerald-700";

const adminSections: AdminSection[] = ["users", "jobs", "community-reports", "employer-requests", "audit-logs", "email-format", "loading-screen", "sla-config"];
const SANITY_STUDIO_URL = import.meta.env.VITE_SANITY_STUDIO_URL || "http://localhost:3333";

const AdminDashboard: React.FC = () => {
  const { t, i18n } = useTranslation();
  const {text: uiText, pageContent, theme} = useSanityManagedInterface("/admin");
  const adminCardStyle = (name: string): React.CSSProperties => ({
    backgroundColor: pageContent[`${name}CardBackgroundColor`] ? String(pageContent[`${name}CardBackgroundColor`]) : undefined,
    borderColor: pageContent[`${name}CardBorderColor`] ? String(pageContent[`${name}CardBorderColor`]) : undefined,
    color: pageContent[`${name}CardTextColor`] ? String(pageContent[`${name}CardTextColor`]) : undefined,
  });
  const adminCardTextStyle = (name: string): React.CSSProperties => ({
    color: pageContent[`${name}CardTextColor`] ? String(pageContent[`${name}CardTextColor`]) : undefined,
  });
  const adminCardImage = (name: string) => pageContent[`${name}CardImageUrl`] ? String(pageContent[`${name}CardImageUrl`]) : "";
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, token, isAuthenticated, isLoading } = useAuth();
  const network = useNetwork();
  const reportStats = useQuery({
    queryKey: ["network", network.id, "reportStats"],
    queryFn: network.api.reportStats,
    enabled: network.enabled && isAdminRole(user?.role),
  });
  const [activeSection, setActiveSection] = useState<AdminSection>("users");
  const [usersPanelOpen, setUsersPanelOpen] = useState(true);
  const [jobsPanelOpen, setJobsPanelOpen] = useState(true);
  const [activeSettingsSection, setActiveSettingsSection] = useState<AdminSection | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [jobs, setJobs] = useState<AdminJobPost[]>([]);
  const [requests, setRequests] = useState<RecruiterApplication[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(0);
  const [auditPageSize, setAuditPageSize] = useState(20);
  const [auditSort, setAuditSort] = useState<{ key: "createdAt" | "actorEmail" | "action" | "targetType" | "description"; direction: "asc" | "desc" }>({ key: "createdAt", direction: "desc" });
  const [auditAction, setAuditAction] = useState<AuditAction | "">("");
  const [auditTargetType, setAuditTargetType] = useState<AuditTargetType | "">("");
  const [auditActorEmail, setAuditActorEmail] = useState("");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [selectedJob, setSelectedJob] = useState<AdminJobPost | null>(null);
  const [jobPendingDelete, setJobPendingDelete] = useState<{ job: AdminJobPost; mode: JobDeleteMode } | null>(null);
  const [rejectingRequest, setRejectingRequest] = useState<RecruiterApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [loadingData, setLoadingData] = useState(true);
  const [actionId, setActionId] = useState<string | number | null>(null);
  const [jobStatusFilter, setJobStatusFilter] = useState<JobStatusFilter>("ALL");
  const [jobHiddenFilter, setJobHiddenFilter] = useState<JobHiddenFilter>("ALL");
  const [jobModeFilter, setJobModeFilter] = useState<ScreeningModeFilterValue>("ALL");
  const [jobDateFilter, setJobDateFilter] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [userPageSize, setUserPageSize] = useState(10);
  const [activeJobPage, setActiveJobPage] = useState(1);
  const [trashedJobPage, setTrashedJobPage] = useState(1);
  const [jobPageSize, setJobPageSize] = useState(10);
  const [userSort, setUserSort] = useState<{ key: UserSortKey; direction: SortDirection }>({
    key: "email",
    direction: "asc",
  });
  const [jobSort, setJobSort] = useState<{ key: JobSortKey; direction: SortDirection }>({
    key: "createdAt",
    direction: "desc",
  });
  const [userRoleFilter, setUserRoleFilter] = useState<UserRoleFilter>("ALL");
  const [userStatusFilter, setUserStatusFilter] = useState<UserStatusFilter>("ALL");
  const [jobSearch, setJobSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");

          
  const setUrlPage = (key: string, page: number) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, String(page));
    setSearchParams(next);
  };

  const setAuditUrlPage = (page: number) => setUrlPage("auditPage", page);

  const resetAuditPage = () => {
    setAuditPage(0);
    setAuditUrlPage(1);
  };
  const [managedConfig, setManagedConfig] = useState<ManagedSiteConfig>(defaultManagedSiteConfig);

  const activeJobs = useMemo(() => jobs.filter((job) => !isTrashedJob(job)), [jobs]);
  const trashedJobs = useMemo(() => jobs.filter(isTrashedJob), [jobs]);
  const applyJobFilters = useCallback(
    (items: AdminJobPost[]) => items.filter((job) => {
      const statusMatches = jobStatusFilter === "ALL" || normalizeJobStatus(job.status) === jobStatusFilter;
      const hiddenMatches =
        jobHiddenFilter === "ALL" ||
        jobHiddenFilter === "TRASH" ||
        (jobHiddenFilter === "HIDDEN" ? Boolean(job.hidden) : !job.hidden);
      const dateMatches = !jobDateFilter || job.createdAt?.slice(0, 10) === jobDateFilter;
      const modeMatches = jobModeFilter === "ALL" || resolveEffectiveScreeningMode(job.blindScreeningMode, job.blindModeEnabled) === jobModeFilter;
      const searchMatches =
        !jobSearch ||
        job.title.toLowerCase().includes(jobSearch.toLowerCase()) ||
        (job.company || "").toLowerCase().includes(jobSearch.toLowerCase());

      return statusMatches && hiddenMatches && dateMatches && searchMatches && modeMatches;
    }),
    [jobDateFilter, jobHiddenFilter, jobModeFilter, jobStatusFilter, jobSearch],
  );
  const filteredActiveJobs = useMemo(() => applyJobFilters(activeJobs), [activeJobs, applyJobFilters]);
  const filteredTrashedJobs = useMemo(() => applyJobFilters(trashedJobs), [applyJobFilters, trashedJobs]);
  const sortJobs = useCallback(
    (items: AdminJobPost[]) =>
      [...items].sort((first, second) => {
        switch (jobSort.key) {
          case "title":
            return compareNullable(first.title, second.title, jobSort.direction);
          case "company":
            return compareNullable(first.company ?? null, second.company ?? null, jobSort.direction);
          case "recruiter":
            return compareNullable(
              first.employerEmail || first.employerName || null,
              second.employerEmail || second.employerName || null,
              jobSort.direction,
            );
          case "createdAt":
            return compareNullable(getTimeValue(first.createdAt), getTimeValue(second.createdAt), jobSort.direction);
          case "deletedAt":
            return compareNullable(getTimeValue(first.deletedAt), getTimeValue(second.deletedAt), jobSort.direction);
          case "status":
            return compareNullable(normalizeJobStatus(first.status), normalizeJobStatus(second.status), jobSort.direction);
          case "hidden":
            return compareNullable(first.hidden ? 1 : 0, second.hidden ? 1 : 0, jobSort.direction);
          default:
            return 0;
        }
      }),
    [jobSort.direction, jobSort.key],
  );
  const sortedActiveJobs = useMemo(() => sortJobs(filteredActiveJobs), [filteredActiveJobs, sortJobs]);
  const sortedTrashedJobs = useMemo(() => sortJobs(filteredTrashedJobs), [filteredTrashedJobs, sortJobs]);
  const pendingRequests = useMemo(
    () => requests.filter((request) => request.status === "PENDING"),
    [requests],
  );
  const pendingRequestByApplicantId = useMemo(
    () => new Map(pendingRequests.map((request) => [String(request.applicantId), request])),
    [pendingRequests],
  );
  const sortedUsers = useMemo(
    () =>
      users
        .filter((account) => userRoleFilter === "ALL" || normalizeRoleName(account.role) === userRoleFilter)
        .filter((account) => {
          if (userStatusFilter === "ALL") return true;
          const restricted = isRestrictedUser(account);
          return userStatusFilter === "RESTRICTED" ? restricted : !restricted;
        })
        .filter((account) => {
          const fullName = `${account.lastName ?? ""} ${account.firstName ?? ""}`.trim();
          return (
            !userSearch ||
            account.email.toLowerCase().includes(userSearch.toLowerCase()) ||
            fullName.toLowerCase().includes(userSearch.toLowerCase())
          );
        })
        .sort((first, second) => {
          switch (userSort.key) {
            case "email":
              return compareNullable(first.email, second.email, userSort.direction);
            case "fullName":
              return compareNullable(
                `${first.lastName ?? ""} ${first.firstName ?? ""}`.trim(),
                `${second.lastName ?? ""} ${second.firstName ?? ""}`.trim(),
                userSort.direction,
              );
            case "role":
              return compareNullable(getUserRolePriority(first.role), getUserRolePriority(second.role), userSort.direction);
            case "status":
              return compareNullable(isRestrictedUser(first) ? 1 : 0, isRestrictedUser(second) ? 1 : 0, userSort.direction);
            default:
              return 0;
          }
        }),
    [userRoleFilter, userSort.direction, userSort.key, userStatusFilter, users, userSearch],
  );
  const paginatedUsers = useMemo(
    () => paginateItems(sortedUsers, userPage, userPageSize),
    [sortedUsers, userPage, userPageSize],
  );
  const paginatedActiveJobs = useMemo(
    () => paginateItems(sortedActiveJobs, activeJobPage, jobPageSize),
    [activeJobPage, jobPageSize, sortedActiveJobs],
  );
  const paginatedTrashedJobs = useMemo(
    () => paginateItems(sortedTrashedJobs, trashedJobPage, jobPageSize),
    [jobPageSize, sortedTrashedJobs, trashedJobPage],
  );
  const formatAdminDate = useCallback(
    (value?: string | null) => formatDateTime(value, i18n.resolvedLanguage),
    [i18n.resolvedLanguage],
  );
  const selectedUserCvUrl = useMemo(
    () => (selectedUser ? getPrimaryCvUrl(selectedUser) : undefined),
    [selectedUser],
  );

  const renderRecruiterApplicationValue = (key: string, value?: string) => {
    if (!value) return <span className="text-muted-foreground">-</span>;

    if (key === "addresses") {
      const parsed = parseJsonValue(value);
      if (Array.isArray(parsed)) {
        return (
          <div className="space-y-1">
            {parsed.map((address, index) => {
              if (typeof address !== "object" || address === null) return null;
              const record = address as Record<string, unknown>;
              return (
                <div key={index} className="rounded-md bg-muted/60 p-2">
                  <div>{String(record.headOffice ?? "-")}</div>
                  <div className="text-muted-foreground">
                    {[record.detail, record.district, record.province].filter(Boolean).join(", ")}
                  </div>
                  {record.isDefault ? <div className="text-emerald-700">{t("recruiterVerification.fields.defaultAddressTag")}</div> : null}
                </div>
              );
            })}
          </div>
        );
      }
    }

    if (key === "galleryUrls") {
      const parsed = parseJsonValue(value);
      if (Array.isArray(parsed)) {
        return (
          <div className="flex flex-wrap gap-2">
            {parsed.map((url, index) =>
              typeof url === "string" && url.startsWith("http") ? (
                <a key={url} href={url} target="_blank" rel="noreferrer" className="text-primary underline">
                  {t("common.view")} {index + 1}
                </a>
              ) : null,
            )}
          </div>
        );
      }
    }

    if (value.startsWith("http://") || value.startsWith("https://")) {
      return (
        <a href={value} target="_blank" rel="noreferrer" className="text-primary underline">
          {t("common.view")}
        </a>
      );
    }

    return <span className="whitespace-pre-wrap">{value}</span>;
  };

  useEffect(() => {
    const rawSection = searchParams.get("section") ?? (location.hash === "#community-reports" ? "community-reports" : null);
    const requestedSection = (rawSection === "sla" ? "sla-config" : rawSection) as AdminSection | null;
    if (requestedSection && adminSections.includes(requestedSection)) {
      if (["email-format", "loading-screen", "sla-config"].includes(requestedSection)) setActiveSettingsSection(requestedSection);
      else setActiveSection(requestedSection);
    }

    setAuditPage(getSafePage(searchParams.get("auditPage")) - 1);
  }, [searchParams, location.hash]);

  const openSection = (section: AdminSection) => {
    if (["email-format", "loading-screen", "sla-config"].includes(section)) setActiveSettingsSection(section);
    else setActiveSection(section);
    setSearchParams(section === "users" ? {} : { section });
  };

  const openLoginBrandingStudio = () => {
    window.open(SANITY_STUDIO_URL, "_blank", "noopener,noreferrer");
  };

  const loadAuditLogs = useCallback(async () => {
    if (!token) return;
    try {
      const page = await adminApi.listAuditLogs(token, {
        page: auditPage,
        size: auditPageSize,
        sortBy: auditSort.key,
        direction: auditSort.direction,
        action: auditAction,
        targetType: auditTargetType,
        actorEmail: auditActorEmail.trim(),
      });
      setAuditLogs(page.content);
      setAuditTotal(page.totalElements);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.auditLogs.loadError")));
    }
  }, [auditAction, auditActorEmail, auditPage, auditPageSize, auditSort, auditTargetType, token, t]);

  const loadEmailTemplateConfig = useCallback(async () => {
    try {
      const config = await loadManagedSiteConfig();
      setManagedConfig(config);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.emailFormat.loadError")));
    }
  }, [t]);

  useEffect(() => {
    if (activeSettingsSection === "email-format" || activeSettingsSection === "loading-screen") {
      loadEmailTemplateConfig();
    }
  }, [activeSettingsSection, loadEmailTemplateConfig]);

  const loadData = useCallback(async () => {
    if (!token) return;

    setLoadingData(true);
    try {
      const [userResult, jobResult, requestResult] = await Promise.allSettled([
        adminApi.listUsers(token),
        adminApi.listJobs(token),
        recruiterApi.listApplications(token),
      ]);

      if (userResult.status === "fulfilled") {
        setUsers(userResult.value);
      } else {
        toast.error(getErrorMessage(userResult.reason, t("admin.loadError")));
      }

      if (jobResult.status === "fulfilled") {
        setJobs(jobResult.value);
      } else {
        setJobs([]);
        toast.error(getErrorMessage(jobResult.reason, t("admin.jobs.loadError")));
      }

      if (requestResult.status === "fulfilled") {
        setRequests(requestResult.value);
      } else {
        setRequests([]);
      }
    } finally {
      setLoadingData(false);
    }
  }, [token, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    let cancelled = false;

    loadManagedSiteConfig()
      .then((config) => {
        if (cancelled) return;
        setManagedConfig(config);
      })
      .catch(() => {
        if (!cancelled) {
          toast.error(t("admin.emailFormat.loadError"));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    if (activeSection === "audit-logs") {
      loadAuditLogs();
    }
  }, [activeSection, loadAuditLogs]);

  useEffect(() => {
    setUserPage(1);
  }, [userRoleFilter, userSort.direction, userSort.key, userStatusFilter]);

  useEffect(() => {
    setActiveJobPage(1);
    setTrashedJobPage(1);
  }, [jobDateFilter, jobHiddenFilter, jobModeFilter, jobSort.direction, jobSort.key, jobStatusFilter]);

  const requireConfirm = (message: string) => window.confirm(message);

  const handleRoleChange = async (targetUser: AdminUser, role: UserRole) => {
    if (!token) return;
    if (normalizeRoleName(targetUser.role) === role) return;
    if (role === USER_ROLES.ADMIN && !isAdminRole(targetUser.role)) {
      toast.error(t("admin.roleAdminLocked"));
      return;
    }

    setActionId(targetUser.id);
    try {
      await adminApi.setUserRole(token, targetUser.id, role);

      toast.success(t("admin.roleUpdateSuccess"));
      await loadData();
    } catch (error: unknown) {
      if (isApiError(error) && error.status === 403) {
        toast.error(t("admin.roleUpdateForbidden"));
      } else {
        toast.error(error instanceof Error ? error.message : t("admin.roleUpdateError"));
      }
    } finally {
      setActionId(null);
    }
  };

  const handleRevokeRecruiterApplication = async (application: RecruiterApplication) => {
    if (!token) return;
    if (
      !requireConfirm(
        t("admin.revokeRecruiterConfirm"),
      )
    ) {
      return;
    }

    setActionId(application.id);
    try {
      await recruiterApi.revokeApplication(token, application.id);

      toast.success(t("admin.revokeRecruiterSuccess"));
      await loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.revokeRecruiterError")));
    } finally {
      setActionId(null);
    }
  };

  const handleRestoreRecruiterApplication = async (application: RecruiterApplication) => {
    if (!token) return;

    setActionId(application.id);
    try {
      await recruiterApi.restoreApplication(token, application.id);

      toast.success(t("admin.restoreRecruiterSuccess"));
      await loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.restoreRecruiterError")));
    } finally {
      setActionId(null);
    }
  };

  const handleRestriction = async (targetUser: AdminUser, restricted: boolean) => {
    if (!token) return;

    setActionId(targetUser.id);
    try {
      await adminApi.setUserRestriction(token, targetUser.id, restricted);

      toast.success(restricted ? t("admin.restrictionSetSuccess") : t("admin.restrictionRemovedSuccess"));
      await loadData();
    } catch (error: unknown) {
      if (isApiError(error) && error.status === 403) {
        toast.error(t("admin.restrictionForbidden"));
      } else {
        toast.error(error instanceof Error ? error.message : t("admin.restrictionUpdateError"));
      }
    } finally {
      setActionId(null);
    }
  };

  const handleTrashJob = async (job: AdminJobPost) => {
    if (!token) return;

    setActionId(job.id);
    try {
      await adminApi.moveJobToTrash(token, job.id);

      toast.success(t("admin.trashJobSuccess"));
      await loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.trashJobError")));
    } finally {
      setActionId(null);
    }
  };

  const handleRestoreJob = async (job: AdminJobPost) => {
    if (!token) return;

    setActionId(job.id);
    try {
      await adminApi.restoreJob(token, job.id);

      toast.success(t("admin.restoreJobSuccess"));
      await loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.restoreJobError")));
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteJobPermanently = async (job: AdminJobPost) => {
    if (!token) return;

    setActionId(job.id);
    try {
      await adminApi.deleteJobPermanently(token, job.id);
      toast.success(t("admin.deleteJobSuccess"));
      await loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.deleteJobError")));
    } finally {
      setActionId(null);
    }
  };

  const confirmJobDelete = async () => {
    if (!jobPendingDelete) return;

    const { job, mode } = jobPendingDelete;
    if (mode === "trash") {
      await handleTrashJob(job);
    } else {
      await handleDeleteJobPermanently(job);
    }
    setJobPendingDelete(null);
  };

  const handleReviewRequest = async (
    application: RecruiterApplication,
    approved: boolean,
    reason?: string,
  ) => {
    if (!token) return;

    setActionId(application.id);
    try {
      await recruiterApi.reviewApplication(token, application.id, approved, reason);

      toast.success(approved ? t("admin.approveRecruiterSuccess") : t("admin.rejectRequestSuccess"));
      setRejectingRequest(null);
      setRejectionReason("");
      await loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.reviewRequestError")));
    } finally {
      setActionId(null);
    }
  };

  const handleReviewJob = async (job: AdminJobPost, approved: boolean) => {
    if (!token) return;
    if (!approved && !requireConfirm(t("admin.jobs.rejectConfirm"))) return;

    setActionId(job.id);
    try {
      if (approved) {
        await moderatorApi.approveJob(token, job.id);
        toast.success(t("admin.jobs.approveSuccess"));
      } else {
        await moderatorApi.rejectJob(token, job.id);
        toast.success(t("admin.jobs.rejectSuccess"));
      }
      await loadData();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, approved ? t("admin.jobs.approveError") : t("admin.jobs.rejectError")));
    } finally {
      setActionId(null);
    }
  };

  const handleToggleJobHidden = async (job: AdminJobPost) => {
    if (!token) return;

    setActionId(job.id);
    try {
      const updatedJob = await adminApi.toggleJobHidden(token, job.id, !job.hidden);
      setJobs((currentJobs) =>
        currentJobs.map((currentJob) => (String(currentJob.id) === String(updatedJob.id) ? updatedJob : currentJob)),
      );
      toast.success(updatedJob.hidden ? t("recruiter.toast.hideSuccess") : t("recruiter.toast.showSuccess"));
      await loadData();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("recruiter.toast.statusError"));
    } finally {
      setActionId(null);
    }
  };

  const updateUserSort = (key: UserSortKey) => {
    setUserSort((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  const updateJobSort = (key: JobSortKey) => {
    setJobSort((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  const renderUserSortableHeader = (key: UserSortKey, label: string) => {
    const active = userSort.key === key;
    const SortIcon = !active ? ArrowUpDown : userSort.direction === "asc" ? ArrowUp : ArrowDown;

    return (
      <button
        type="button"
        className="inline-flex items-center gap-2 rounded-sm text-left font-medium transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onClick={() => updateUserSort(key)}
      >
        <span>{label}</span>
        <SortIcon className={`h-3.5 w-3.5 ${active ? "text-primary" : "text-muted-foreground"}`} />
      </button>
    );
  };

  const renderJobSortableHeader = (key: JobSortKey, label: string) => {
    const active = jobSort.key === key;
    const SortIcon = !active ? ArrowUpDown : jobSort.direction === "asc" ? ArrowUp : ArrowDown;

    return (
      <button
        type="button"
        className="inline-flex items-center gap-2 whitespace-nowrap rounded-sm text-left font-medium transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        onClick={() => updateJobSort(key)}
      >
        <span>{label}</span>
        <SortIcon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`} />
      </button>
    );
  };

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

  if (!isAdminRole(user?.role)) {
    return <Navigate to="/" replace />;
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <SanityPageSections routePath="/admin" placement="top" />
      {pageContent.heroVisible !== false && <section
        className="hero-gradient py-6 text-white shadow-sm sm:py-8"
        style={theme.headerImageUrl ? {
          backgroundImage: `linear-gradient(rgba(15, 23, 42, 0.72), rgba(30, 64, 175, 0.72)), url(${theme.headerImageUrl})`,
          backgroundSize: "cover",
          backgroundPosition: theme.headerImagePosition || "center",
          backgroundRepeat: "no-repeat",
        } : undefined}
      >
        <div className="container mx-auto max-w-6xl px-3 sm:px-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge variant="outline" className={`mb-3 px-4 py-1.5 text-xs sm:px-5 sm:py-2 sm:text-sm ${getRoleBadgeDarkClassName(USER_ROLES.ADMIN)}`}>
                {uiText("role.ADMIN", t("role.ADMIN"))}
              </Badge>
              <h1 className="text-2xl font-bold text-white sm:text-3xl">{uiText("admin.title", t("admin.title"))}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100/90">
                {uiText("admin.description", t("admin.description"))}
              </p>
            </div>
            <Button variant="outline" className="w-full gap-2 border-white/30 bg-white text-slate-900 shadow-sm hover:border-primary hover:bg-white hover:text-primary sm:w-auto" onClick={loadData} disabled={loadingData}>
              {loadingData ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {t("common.refresh")}
            </Button>
          </div>
        </div>
      </section>}

      <SanityPageSections routePath="/admin" placement="afterHero" />

      <section className="container mx-auto max-w-6xl space-y-5 px-3 py-5 sm:space-y-6 sm:px-4 sm:py-8">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {pageContent.usersCardVisible !== false && <Card
            className={`cursor-pointer transition hover:shadow-md ${activeSection === "users" ? "border-primary" : ""}`}
            style={adminCardStyle("users")}
            onClick={() => openSection("users")}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug" style={adminCardTextStyle("users")}>{uiText("admin.stats.usersTitle", t("admin.stats.usersTitle"))}</CardTitle>
              {adminCardImage("users") ? <img src={adminCardImage("users")} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/80 p-1 object-contain sm:h-10 sm:w-10" /> : <Users className="h-5 w-5 shrink-0 text-primary" />}
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-3xl font-bold leading-none">{users.length}</div>
              <p className="mt-1.5 text-xs text-slate-500">{uiText("admin.stats.usersDescription", t("admin.stats.usersDescription"))}</p>
            </CardContent>
          </Card>}

          {pageContent.jobsCardVisible !== false && <Card
            className={`cursor-pointer transition hover:shadow-md ${activeSection === "jobs" ? "border-primary" : ""}`}
            style={adminCardStyle("jobs")}
            onClick={() => openSection("jobs")}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug" style={adminCardTextStyle("jobs")}>{uiText("admin.stats.jobsTitle", t("admin.stats.jobsTitle"))}</CardTitle>
              {adminCardImage("jobs") ? <img src={adminCardImage("jobs")} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/80 p-1 object-contain sm:h-10 sm:w-10" /> : <Briefcase className="h-5 w-5 shrink-0 text-primary" />}
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-3xl font-bold leading-none">{jobs.length}</div>
              <p className="mt-1.5 text-xs text-slate-500">{t("admin.stats.trashCount", { count: trashedJobs.length })}</p>
            </CardContent>
          </Card>}

          <Card
            className={`cursor-pointer transition hover:shadow-md ${activeSection === "community-reports" ? "border-primary" : ""}`}
            onClick={() => openSection("community-reports")}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug">{t("network.reports")}</CardTitle>
              <Flag className="h-5 w-5 shrink-0 text-amber-600" />
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-3xl font-bold leading-none">{reportStats.data ? reportStats.data.pending + reportStats.data.hidden + reportStats.data.dismissed : "—"}</div>
              <p className="mt-1.5 text-xs text-slate-500">{t("network.moderationStats.sectionDescription")}</p>
            </CardContent>
          </Card>

          {pageContent.auditLogsCardVisible !== false && <Card
            className={`cursor-pointer transition hover:shadow-md ${activeSection === "audit-logs" ? "border-primary" : ""}`}
            style={adminCardStyle("auditLogs")}
            onClick={() => openSection("audit-logs")}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug" style={adminCardTextStyle("auditLogs")}>{t("admin.stats.auditLogsTitle")}</CardTitle>
              {adminCardImage("auditLogs") ? <img src={adminCardImage("auditLogs")} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/80 p-1 object-contain sm:h-10 sm:w-10" /> : <ClipboardList className="h-5 w-5 shrink-0 text-red-600" />}
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <div className="text-3xl font-bold leading-none">{auditTotal}</div>
              <p className="mt-1.5 text-xs text-slate-500">{t("admin.stats.auditLogsDescription")}</p>
            </CardContent>
          </Card>}


        </div>

        {loadingData ? (
          <Card>
            <CardContent className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </CardContent>
          </Card>
        ) : (
          <>
            {activeSection === "users" && pageContent.usersPanelVisible !== false && (
              <Card style={{
                backgroundColor: pageContent.usersPanelBackgroundColor ? String(pageContent.usersPanelBackgroundColor) : undefined,
                borderColor: pageContent.usersPanelBorderColor ? String(pageContent.usersPanelBorderColor) : undefined,
                color: pageContent.usersPanelTextColor ? String(pageContent.usersPanelTextColor) : undefined,
              }}>
                <CollapsibleCardHeader open={usersPanelOpen} onToggle={() => setUsersPanelOpen((current) => !current)}>
                  <CardTitle style={{color: pageContent.usersPanelTextColor ? String(pageContent.usersPanelTextColor) : undefined}}>{uiText("admin.users.title", t("admin.users.title"))}</CardTitle>
                </CollapsibleCardHeader>
                <div hidden={!usersPanelOpen}><CardContent>
                  <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-end">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <div className="relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          placeholder={t("admin.users.searchPlaceholder")}
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          className="pl-9 h-10 bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Select value={userRoleFilter} onValueChange={(value) => setUserRoleFilter(value as UserRoleFilter)}>
                        <SelectTrigger className="w-full sm:w-40 h-10 bg-white">
                          <SelectValue placeholder={t("common.role")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">{t("admin.users.allRoles")}</SelectItem>
                          {roleOptions.map((role) => (
                            <SelectItem key={role} value={role}>
                              {t(`role.${role}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={userStatusFilter} onValueChange={(value) => setUserStatusFilter(value as UserStatusFilter)}>
                        <SelectTrigger className="w-full sm:w-40 h-10 bg-white">
                          <SelectValue placeholder={t("common.status")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">{t("admin.users.allStatuses")}</SelectItem>
                          <SelectItem value="ACTIVE">{t("admin.users.active")}</SelectItem>
                          <SelectItem value="RESTRICTED">{t("admin.users.restricted")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="cta"
                        onClick={() => {
                          setUserSearch("");
                          setUserRoleFilter("ALL");
                          setUserStatusFilter("ALL");
                        }}
                        className="w-auto"
                        disabled={!userSearch && userRoleFilter === "ALL" && userStatusFilter === "ALL"}
                      >
                        <RotateCcw className="h-4 w-4" />
                        {t("jobs.filters.reset")}
                      </Button>
                    </div>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{renderUserSortableHeader("email", "Email")}</TableHead>
                        <TableHead>{renderUserSortableHeader("fullName", t("admin.users.fullName"))}</TableHead>
                        <TableHead>{renderUserSortableHeader("role", t("common.role"))}</TableHead>
                        <TableHead>{renderUserSortableHeader("status", t("common.status"))}</TableHead>
                        <TableHead className="text-center">{t("common.actions")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedUsers.items.map((account) => {
                        const restricted = isRestrictedUser(account);

                        return (
                          <TableRow key={account.id}>
                            <TableCell className="max-w-[200px] truncate" title={account.email}>{account.email}</TableCell>
                            <TableCell className="max-w-[150px] truncate" title={`${account.lastName ?? ""} ${account.firstName ?? ""}`.trim()}>
                              {account.lastName} {account.firstName}
                            </TableCell>
                            <TableCell>
                              <Select
                                value={normalizeRoleName(account.role)}
                                disabled={actionId === account.id || isAdminRole(account.role)}
                                onValueChange={(role) => handleRoleChange(account, role as UserRole)}
                              >
                                <SelectTrigger
                                  className={`h-auto w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-none ${getRoleBadgeClassName(account.role)}`}
                                >
                                  <SelectValue placeholder={t("admin.users.setRole")} />
                                </SelectTrigger>
                                <SelectContent>
                                  {(isAdminRole(account.role) ? [USER_ROLES.ADMIN] : assignableRoleOptions).map((role) => (
                                    <SelectItem key={role} value={role}>
                                      {t(`role.${role}`)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={getAccountStatusBadgeClassName(Boolean(restricted))}>
                                {restricted ? t("admin.users.restricted") : t("admin.users.active")}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap justify-center gap-2">
                                <div className="relative">
                                  <ActionIconButton
                                    icon={Eye}
                                    label={t("common.view")}
                                    variantStyle="view"
                                    onClick={() =>
                                      navigate(`/admin/users/${encodeURIComponent(String(account.id))}`)
                                    }
                                  />
                                </div>
                                <ActionIconButton
                                  icon={ShieldAlert}
                                  label={restricted ? t("admin.users.unrestrict") : t("admin.users.restrict")}
                                  variantStyle={restricted ? "restore" : "warning"}
                                  disabled={actionId === account.id || isAdminRole(account.role)}
                                  onClick={() => handleRestriction(account, !restricted)}
                                />

                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  <PaginationControls
                    page={paginatedUsers.page}
                    totalPages={paginatedUsers.totalPages}
                    onPageChange={setUserPage}
                    pageSize={userPageSize}
                    onPageSizeChange={setUserPageSize}
                  />
                </CardContent></div>
              </Card>
            )}

            {activeSection === "jobs" && pageContent.jobsPanelVisible !== false && (
              <Card>
                <CollapsibleCardHeader open={jobsPanelOpen} onToggle={() => setJobsPanelOpen((current) => !current)}>
                  <CardTitle>{uiText("admin.jobs.title", t("admin.jobs.title"))}</CardTitle>
                </CollapsibleCardHeader>
                <div hidden={!jobsPanelOpen}><CardContent>
                  <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-end">
                    <div className="flex flex-1 items-center gap-2 max-w-md">
                      <div className="relative w-full">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          placeholder={t("admin.jobs.searchPlaceholder")}
                          value={jobSearch}
                          onChange={(e) => setJobSearch(e.target.value)}
                          className="pl-9 h-10 bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Select value={jobStatusFilter} onValueChange={(value) => setJobStatusFilter(value as JobStatusFilter)}>
                        <SelectTrigger className="w-full sm:w-40 h-10 bg-white">
                          <SelectValue placeholder={t("admin.jobs.filters.status")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">{t("admin.jobs.filters.allStatuses")}</SelectItem>
                          <SelectItem value="PENDING">{t("admin.jobs.statuses.PENDING")}</SelectItem>
                          <SelectItem value="APPROVED">{t("admin.jobs.statuses.APPROVED")}</SelectItem>
                          <SelectItem value="REJECTED">{t("admin.jobs.statuses.REJECTED")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={jobHiddenFilter} onValueChange={(value) => setJobHiddenFilter(value as JobHiddenFilter)}>
                        <SelectTrigger className="w-full sm:w-40 h-10 bg-white">
                          <SelectValue placeholder={t("admin.jobs.filters.hidden")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ALL">{t("admin.jobs.filters.allVisibility")}</SelectItem>
                          <SelectItem value="VISIBLE">{t("admin.jobs.filters.visibleOnly")}</SelectItem>
                          <SelectItem value="HIDDEN">{t("admin.jobs.filters.hiddenOnly")}</SelectItem>
                          <SelectItem value="TRASH">{t("admin.jobs.trashTab")}</SelectItem>
                        </SelectContent>
                      </Select>
                      <ScreeningModeFilter value={jobModeFilter} onChange={setJobModeFilter} />
                      <Input
                        type="date"
                        value={jobDateFilter}
                        onChange={(event) => setJobDateFilter(event.target.value)}
                        className="w-full sm:w-40 h-10 bg-white"
                        aria-label={t("admin.jobs.filters.date")}
                      />
                      <Button
                        type="button"
                        variant="cta"
                        onClick={() => {
                          setJobSearch("");
                          setJobStatusFilter("ALL");
                          setJobHiddenFilter("ALL");
                          setJobModeFilter("ALL");
                          setJobDateFilter("");
                        }}
                        className="w-auto"
                        disabled={!jobSearch && jobStatusFilter === "ALL" && jobHiddenFilter === "ALL" && jobModeFilter === "ALL" && !jobDateFilter}
                      >
                        <RotateCcw className="h-4 w-4" />
                        {t("jobs.filters.reset")}
                      </Button>
                    </div>
                  </div>
                  {jobHiddenFilter === "TRASH" ? (
                    <>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{renderJobSortableHeader("title", t("admin.jobs.titleColumn"))}</TableHead>
                            <TableHead>{renderJobSortableHeader("company", t("common.company"))}</TableHead>
                            <TableHead>{renderJobSortableHeader("deletedAt", t("admin.jobs.deletedDate"))}</TableHead>
                            <TableHead className="text-center">{t("common.actions")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedTrashedJobs.items.map((job) => (
                            <TableRow key={job.id}>
                              <TableCell className="font-semibold text-slate-900 max-w-[200px] truncate" title={job.title}>{job.title}</TableCell>
                              <TableCell className="text-slate-700 max-w-[150px] truncate" title={job.company || ""}>{job.company || "-"}</TableCell>
                              <TableCell className="text-slate-500 text-xs">{formatAdminDate(job.deletedAt)}</TableCell>
                              <TableCell>
                                <div className="flex justify-center gap-2">
                                  <ActionIconButton
                                    icon={RotateCcw}
                                    label={t("admin.jobs.restore")}
                                    variantStyle="restore"
                                    disabled={actionId === job.id}
                                    onClick={(e) => { e.stopPropagation(); handleRestoreJob(job); }}
                                  />
                                  <ActionIconButton
                                    icon={Trash2}
                                    label={t("admin.jobs.deletePermanent")}
                                    variantStyle="delete"
                                    disabled={actionId === job.id}
                                    onClick={(e) => { e.stopPropagation(); setJobPendingDelete({ job, mode: "permanent" }); }}
                                  />
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <PaginationControls
                        page={paginatedTrashedJobs.page}
                        totalPages={paginatedTrashedJobs.totalPages}
                        onPageChange={setTrashedJobPage}
                        pageSize={jobPageSize}
                        onPageSizeChange={setJobPageSize}
                      />
                    </>
                  ) : (
                    <>
                      <div className="overflow-hidden rounded-xl border border-slate-100 bg-white">
                      <Table className="min-w-0 [&_td]:px-2 [&_th]:px-2">
                        <TableHeader className="bg-white">
                          <TableRow className="hover:bg-white">
                            <TableHead>{renderJobSortableHeader("title", t("admin.jobs.titleColumn"))}</TableHead>
                            <TableHead>{renderJobSortableHeader("company", t("common.company"))}</TableHead>
                            <TableHead>{renderJobSortableHeader("recruiter", t("common.recruiter"))}</TableHead>
                            <TableHead className="w-24 px-2 sm:px-2">{renderJobSortableHeader("createdAt", t("admin.jobs.postedDate"))}</TableHead>
                            <TableHead>{renderJobSortableHeader("status", t("common.status"))}</TableHead>
                            <TableHead className="w-20 text-center">
                              <div className="flex justify-center">
                                {renderJobSortableHeader("hidden", t("admin.jobs.hiddenColumn"))}
                              </div>
                            </TableHead>
                            <TableHead className="px-2 text-center sm:px-2">{t("common.actions")}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paginatedActiveJobs.items.map((job) => {
                            const jobStatus = normalizeJobStatus(job.status);
                            const postedDate = job.createdAt ? new Date(job.createdAt) : null;
                            const hasValidPostedDate = postedDate && !Number.isNaN(postedDate.getTime());
                            const screeningMode = resolveEffectiveScreeningMode(job.blindScreeningMode, job.blindModeEnabled);

                            return (
                              <TableRow key={job.id} className="cursor-pointer hover:bg-slate-50/50 transition-colors" onClick={() => navigate(`/jobs/${job.id}`)}>
                                <TableCell className="max-w-[240px]">
                                  <div className="truncate font-semibold text-slate-900" title={job.title}>{job.title}</div>
                                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                    {screeningMode !== "STANDARD_CV" && <BlindModeBadge variant="compact" screeningMode={screeningMode} />}
                                    <SlaCommitmentBadge days={job.slaDays ?? 7} labelKey="blindMode.moderator.slaCommitment" />
                                  </div>
                                </TableCell>
                                <TableCell className="text-slate-700">{job.company || "-"}</TableCell>
                                <TableCell className="text-slate-600 max-w-[150px] truncate" title={job.employerEmail || job.employerName || ""}>
                                  {job.employerEmail || job.employerName || "-"}
                                </TableCell>
                                <TableCell className="w-24 px-2 text-xs text-slate-500 sm:px-2">
                                  {hasValidPostedDate ? <time dateTime={job.createdAt} title={formatAdminDate(job.createdAt)} className="flex flex-col whitespace-nowrap leading-5">
                                    <span>{postedDate.toLocaleDateString(getAppLocale(i18n.resolvedLanguage))}</span>
                                    <span>{postedDate.toLocaleTimeString(getAppLocale(i18n.resolvedLanguage))}</span>
                                  </time> : formatAdminDate(job.createdAt)}
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className={`${getReviewStatusBadgeClassName(job.status)} font-medium`}>
                                    {t(`recruiter.status.${jobStatus}`, { defaultValue: jobStatus })}
                                  </Badge>
                                </TableCell>
                                <TableCell className="w-20 text-center">
                                  <div className="flex justify-center">
                                    <span
                                      className={`inline-flex items-center justify-center ${job.hidden ? "text-red-700" : "text-emerald-700"
                                        }`}
                                      title={job.hidden ? t("admin.jobs.filters.hiddenOnly") : t("admin.jobs.filters.visibleOnly")}
                                      aria-label={job.hidden ? t("admin.jobs.filters.hiddenOnly") : t("admin.jobs.filters.visibleOnly")}
                                    >
                                      {job.hidden ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="px-2 sm:px-2">
                                  <div className="flex flex-nowrap justify-center gap-1">
                                    <ActionIconButton icon={FileText} label={t("common.details")} variantStyle="view" disabled={actionId === job.id} onClick={(e) => { e.stopPropagation(); setSelectedJob(job); }} />
                                    <ActionIconButton
                                      icon={job.hidden ? Eye : EyeOff}
                                      label={t(job.hidden ? "recruiter.jobs.show" : "recruiter.jobs.hide")}
                                      variantStyle={job.hidden ? "show" : "hide"}
                                      disabled={actionId === job.id}
                                      onClick={(e) => { e.stopPropagation(); handleToggleJobHidden(job); }}
                                    />
                                    {jobStatus === "PENDING" ? (
                                      <>
                                        <ActionIconButton icon={CheckCircle2} label={t("admin.jobs.approve")} variantStyle="approve" disabled={actionId === job.id} onClick={(e) => { e.stopPropagation(); handleReviewJob(job, true); }} />
                                        <ActionIconButton icon={XCircle} label={t("admin.jobs.reject")} variantStyle="reject" disabled={actionId === job.id} onClick={(e) => { e.stopPropagation(); handleReviewJob(job, false); }} />
                                      </>
                                    ) : (
                                      <ActionIconButton
                                        icon={Trash2}
                                        label={t("admin.jobs.moveToTrash")}
                                        variantStyle="delete"
                                        disabled={actionId === job.id}
                                        onClick={(e) => { e.stopPropagation(); setJobPendingDelete({ job, mode: "trash" }); }}
                                      />
                                    )}
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                      </div>
                      <PaginationControls
                        page={paginatedActiveJobs.page}
                        totalPages={paginatedActiveJobs.totalPages}
                        onPageChange={setActiveJobPage}
                        pageSize={jobPageSize}
                        onPageSizeChange={setJobPageSize}
                      />
                    </>
                  )}
                </CardContent></div>
              </Card>
            )}

            {activeSection === "community-reports" && <Moderation variant="admin" />}

            {activeSection === "audit-logs" && pageContent.auditPanelVisible !== false && (
              <AdminAuditLogsPanel
                auditLogs={auditLogs}
                auditTotal={auditTotal}
                auditPage={auditPage}
                auditPageSize={auditPageSize}
                auditSort={auditSort}
                onSortChange={(key) => { setAuditSort((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" })); resetAuditPage(); }}
                auditAction={auditAction}
                auditTargetType={auditTargetType}
                auditActorEmail={auditActorEmail}
                formatAdminDate={formatAdminDate}
                onActionChange={(value) => {
                  resetAuditPage();
                  setAuditAction(value);
                }}
                onTargetTypeChange={(value) => {
                  resetAuditPage();
                  setAuditTargetType(value);
                }}
                onActorEmailChange={(value) => {
                  resetAuditPage();
                  setAuditActorEmail(value);
                }}
                onResetFilters={() => {
                  resetAuditPage();
                  setAuditAction("");
                  setAuditTargetType("");
                  setAuditActorEmail("");
                }}
                onPageChange={(page) => {
                  setAuditPage(page - 1);
                  setAuditUrlPage(page);
                }}
                onPageSizeChange={(pageSize) => {
                  setAuditPageSize(pageSize);
                  setAuditPage(0);
                }}
              />
            )}
          </>
        )}
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {pageContent.emailFormatCardVisible !== false && <Card
            className={`cursor-pointer transition hover:shadow-md ${activeSettingsSection === "email-format" ? "border-primary" : ""}`}
            style={adminCardStyle("emailFormat")}
            onClick={() => openSection("email-format")}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug" style={adminCardTextStyle("emailFormat")}>
                {t("admin.stats.emailFormatTitle")}
              </CardTitle>
              {adminCardImage("emailFormat") ? <img src={adminCardImage("emailFormat")} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/80 p-1 object-contain sm:h-10 sm:w-10" /> : <Mail className="h-5 w-5 shrink-0 text-emerald-600" />}
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <p className="text-sm text-slate-500">
                {t("admin.stats.emailFormatDescription")}
              </p>
            </CardContent>
          </Card>}

          <Card
            className={`cursor-pointer transition hover:shadow-md ${activeSettingsSection === "loading-screen" ? "border-primary" : ""}`}
            style={adminCardStyle("loadingScreen")}
            onClick={() => openSection("loading-screen")}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug" style={adminCardTextStyle("loadingScreen")}>
                {t("admin.loadingScreen.cardTitle")}
              </CardTitle>
              {adminCardImage("loadingScreen") ? <img src={adminCardImage("loadingScreen")} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/80 p-1 object-contain sm:h-10 sm:w-10" /> : <PanelTop className="h-5 w-5 shrink-0 text-sky-600" />}
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <p className="text-sm text-slate-500">
                {t("admin.loadingScreen.cardDescription")}
              </p>
            </CardContent>
          </Card>

          <Card
            className={`cursor-pointer transition hover:shadow-md ${activeSettingsSection === "sla-config" ? "border-primary" : ""}`}
            onClick={() => openSection("sla-config")}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug">
                {t("sla.admin.sectionNav")}
              </CardTitle>
              <SlidersHorizontal className="h-5 w-5 shrink-0 text-[#2463EB]" />
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <p className="text-sm text-slate-500">
                {t("sla.admin.sectionDesc")}
              </p>
            </CardContent>
          </Card>

          {pageContent.loginBrandingCardVisible !== false && <Card
            className="cursor-pointer transition hover:border-primary hover:shadow-md"
            style={adminCardStyle("loginBranding")}
            onClick={openLoginBrandingStudio}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 p-4 pb-2 sm:p-6 sm:pb-2">
              <CardTitle className="text-sm font-medium leading-snug" style={adminCardTextStyle("loginBranding")}>{t("admin.stats.sanityTitle")}</CardTitle>
              {adminCardImage("loginBranding") ? <img src={adminCardImage("loginBranding")} alt="" className="h-8 w-8 shrink-0 rounded-md bg-white/80 p-1 object-contain sm:h-10 sm:w-10" /> : <Palette className="h-5 w-5 shrink-0 text-amber-600" />}
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
              <p className="text-sm text-slate-500">{t("admin.stats.sanityDescription")}</p>
            </CardContent>
          </Card>}
        </div>
            {activeSettingsSection === "email-format" && pageContent.emailPanelVisible !== false && (
              <AdminEmailFormatPanel
                title={uiText("admin.emailFormat.title", t("admin.emailFormat.title"))}
                token={token}
                managedConfig={managedConfig}
                onConfigSaved={setManagedConfig}
              />
            )}

            {activeSettingsSection === "loading-screen" && (
              <AdminLoadingScreenPanel
                token={token}
                managedConfig={managedConfig}
                onConfigSaved={setManagedConfig}
              />
            )}

            {activeSettingsSection === "sla-config" && token && (
              <AdminSlaConfigPanel token={token} />
            )}

      </section>

      <AlertDialog
        open={Boolean(jobPendingDelete)}
        onOpenChange={(open) => {
          if (!open && actionId !== jobPendingDelete?.job.id) {
            setJobPendingDelete(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {jobPendingDelete?.mode === "permanent"
                ? t("admin.jobs.deletePermanent")
                : t("recruiter.deleteDialog.title")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {jobPendingDelete?.mode === "permanent"
                ? t("admin.deleteJobConfirm")
                : t("recruiter.deleteDialog.description", { title: jobPendingDelete?.job.title || "-" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actionId === jobPendingDelete?.job.id}>
              {t("common.cancel")}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive-dark"
              disabled={actionId === jobPendingDelete?.job.id}
              onClick={confirmJobDelete}
            >
              {jobPendingDelete?.mode === "permanent"
                ? t("admin.jobs.deletePermanent")
                : t("recruiter.deleteDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(selectedUser)} onOpenChange={(open) => !open && setSelectedUser(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("admin.userDialog.title")}</DialogTitle>
            <DialogDescription>{t("admin.userDialog.description")}</DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="grid gap-3 text-sm md:grid-cols-2">
              <div><strong>Email:</strong> {selectedUser.email}</div>
              <div><strong>{t("common.role")}:</strong> {t(`role.${normalizeRoleName(selectedUser.role)}`, { defaultValue: selectedUser.role })}</div>
              <div><strong>{t("admin.users.fullName")}:</strong> {selectedUser.lastName} {selectedUser.firstName}</div>
              <div><strong>{t("admin.userDialog.phone")}:</strong> {selectedUser.phoneNumber || "-"}</div>
              <div><strong>{t("admin.userDialog.gender")}:</strong> {selectedUser.gender || "-"}</div>
              <div><strong>{t("admin.userDialog.dob")}:</strong> {selectedUser.dob || "-"}</div>
              <div><strong>{t("admin.userDialog.createdAt")}:</strong> {formatAdminDate(selectedUser.createdAt)}</div>
              <div><strong>{t("admin.userDialog.cv")}:</strong> {selectedUserCvUrl ? <a className="text-primary underline" href={selectedUserCvUrl} target="_blank" rel="noreferrer">{t("admin.userDialog.viewCv")}</a> : "-"}</div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedUser(null)}>{t("common.close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedJob)} onOpenChange={(open) => !open && setSelectedJob(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t("admin.jobDialog.title")}</DialogTitle>
            <DialogDescription>{t("admin.jobDialog.description")}</DialogDescription>
          </DialogHeader>
          {selectedJob && (
            <div className="space-y-3 text-sm">
              <div className="grid gap-3 md:grid-cols-2">
                <div><strong>{t("admin.jobs.titleColumn")}:</strong> {selectedJob.title}</div>
                <div><strong>{t("common.company")}:</strong> {selectedJob.company || "-"}</div>
                <div><strong>{t("common.recruiter")}:</strong> {selectedJob.employerEmail || selectedJob.employerName || "-"}</div>
                <div><strong>{t("admin.jobDialog.location")}:</strong> {selectedJob.location || "-"}</div>
                <div><strong>{t("common.type")}:</strong> {selectedJob.type ? (JOB_TYPE_OPTIONS.find(o => o.value === selectedJob.type)?.labelKey ? t(JOB_TYPE_OPTIONS.find(o => o.value === selectedJob.type)!.labelKey!) : selectedJob.type) : "-"}</div>
                <div><strong>{t("common.salary")}:</strong> {formatSalaryRangeLabel(selectedJob.salary, selectedJob.currency, t)}</div>
                <div><strong>{t("recruiter.form.workMode")}:</strong> {selectedJob.mode ? (WORK_MODE_OPTIONS.find(o => o.value === selectedJob.mode)?.labelKey ? t(WORK_MODE_OPTIONS.find(o => o.value === selectedJob.mode)!.labelKey!) : selectedJob.mode) : "-"}</div>
                <div><strong>{t("recruiter.form.experience")}:</strong> {selectedJob.experience ? (defaultJobFilterOptions.experience.find(o => o.value === selectedJob.experience)?.labelKey ? t(defaultJobFilterOptions.experience.find(o => o.value === selectedJob.experience)!.labelKey!) : selectedJob.experience) : "-"}</div>
              </div>
              <div>
                <strong>{t("common.description")}:</strong>
                <div className="mt-2 max-h-64 overflow-y-auto rounded-md border border-slate-200 bg-slate-50 p-3">
                  <SafeMarkdownPreview content={selectedJob.description || ""} emptyMessage="-" />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedJob(null)}>{t("common.close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(rejectingRequest)} onOpenChange={(open) => !open && setRejectingRequest(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin.rejectDialog.title")}</DialogTitle>
            <DialogDescription>{t("admin.rejectDialog.description")}</DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectionReason}
            onChange={(event) => setRejectionReason(event.target.value)}
            placeholder={t("admin.rejectDialog.placeholder")}
          />
          <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4" />
            {t("admin.rejectDialog.warning")}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectingRequest(null)}>{t("common.cancel")}</Button>
            <Button
              variant="destructive"
              onClick={() => rejectingRequest && handleReviewRequest(rejectingRequest, false, rejectionReason)}
            >
              {t("admin.requests.reject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <SanityPageSections routePath="/admin" placement="bottom" />
    </main>
  );
};

export default AdminDashboard;
