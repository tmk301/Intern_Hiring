import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Heart,
  Loader2,
  MapPin,
  MessageSquareQuote,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { blindPassportApi } from "@/api/blindPassport";
import { candidateApi, type CandidateApplication, type PublicJobPost } from "@/lib/api";
import {
  getReviewStatusBadgeClassName,
  getReviewStatusTranslationKey,
  getRoleBadgeClassName,
  getRoleBadgeDarkClassName,
} from "@/lib/dashboardStyles";
import { isCandidateRole, USER_ROLES } from "@/lib/roles";
import { CURRENCY_OPTIONS, defaultJobFilterOptions, getSalaryRangeOption, formatSalaryRangeLabel, JOB_TYPE_OPTIONS, WORK_MODE_OPTIONS } from "@/components/jobs/jobFilterConfig";
import { FavoriteJobButton } from "@/components/jobs/FavoriteJobButton";
import { formatDateOnly, formatDateTime, getSlaRemainingInfo } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { paginateItems } from "@/lib/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SanityPageSections } from "@/components/sanity/SanityPageSections";
import { useSanityInterfaceText } from "@/lib/sanityInterfaceText";

const getOptionLabel = (
  options: Array<{ value: string; labelKey?: string }>,
  value: string | null | undefined,
  translate: (key: string) => string,
) => {
  if (!value) return "";
  const option = options.find((item) => item.value === value);
  return option?.labelKey ? translate(option.labelKey) : value;
};

const ApplicationCard = ({ application }: { application: CandidateApplication }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const jobTypeLabel = getOptionLabel(JOB_TYPE_OPTIONS, application.jobType, t);
  const workModeLabel = getOptionLabel(WORK_MODE_OPTIONS, application.mode, t);
  const salaryLabel = application.salary ? formatSalaryRangeLabel(application.salary, application.currency, t) : "";
  const experienceLabel = getOptionLabel(defaultJobFilterOptions.experience, application.experience, t);
  const slaRemaining = getSlaRemainingInfo(application.slaDeadlineAt);
  const rejectionTags = Array.isArray(application.rejectionTags) ? application.rejectionTags : [];
  const hasRejectionFeedback =
    application.status === "REJECTED" && (rejectionTags.length > 0 || Boolean(application.rejectionNote));

  const renderStatusIcon = () => {
    switch (application.status) {
      case "ACCEPTED":
        return <CheckCircle2 className="mr-1 h-3.5 w-3.5" />;
      case "SHORTLISTED":
        return <ShieldCheck className="mr-1 h-3.5 w-3.5" />;
      case "OVERDUE":
        return <AlertTriangle className="mr-1 h-3.5 w-3.5" />;
      case "REJECTED":
      case "EXPIRED_NO_RESPONSE":
        return <XCircle className="mr-1 h-3.5 w-3.5" />;
      case "BLIND_REVIEW":
        return <ShieldCheck className="mr-1 h-3.5 w-3.5" />;
      default:
        return <Clock3 className="mr-1 h-3.5 w-3.5" />;
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/jobs/${application.jobId}`)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate(`/jobs/${application.jobId}`);
        }
      }}
      className="group relative overflow-hidden rounded-xl border bg-card p-5 shadow-soft transition-smooth hover:-translate-y-1 hover:shadow-medium cursor-pointer"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary to-primary-light" />
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/10 transition-smooth group-hover:scale-125" />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className={`inline-flex items-center ${getReviewStatusBadgeClassName(application.status)}`}>
              {renderStatusIcon()}
              {t(`recruiter.applications.statuses.${getReviewStatusTranslationKey(application.status)}`)}
            </Badge>
            {application.isBlind && application.anonymousCode && (
              <Badge variant="outline" className="inline-flex items-center gap-1 border-primary/30 bg-primary/10 font-mono text-xs text-[#0F3EA3]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t("blindMode.badge.anonymousCode", { code: application.anonymousCode })}
              </Badge>
            )}
            {application.hasBlindCv && (
              <Badge variant="outline" className="inline-flex items-center gap-1 border-blue-200 bg-blue-50 text-xs text-[#0F3EA3]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t("blindMode.badge.blindCvOnly")}
              </Badge>
            )}
            {application.vivaSummary && (
              <Badge variant="outline" className="inline-flex items-center gap-1 border-emerald-200 bg-emerald-50 text-xs text-emerald-700">
                <Award className="h-3.5 w-3.5" />
                {t("viva.scoreLabel", { score: application.vivaSummary.authenticityScore ?? 0 })}
              </Badge>
            )}
            {jobTypeLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{jobTypeLabel}</Badge>}
            {salaryLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{salaryLabel}</Badge>}
            {workModeLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{workModeLabel}</Badge>}
            {experienceLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{experienceLabel}</Badge>}
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground">{application.jobTitle || t("candidateDashboard.jobPosition")}</h2>
            <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><BriefcaseBusiness className="h-4 w-4 text-primary" />{application.company || t("candidateDashboard.recruitingCompany")}</p>
          </div>
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
            {application.location && <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1"><MapPin className="h-4 w-4 text-primary" />{application.location}</span>}
            <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1"><CalendarDays className="h-4 w-4 text-primary" />{t("candidateDashboard.appliedDate", { date: formatDateOnly(application.appliedAt, i18n.resolvedLanguage) })}</span>
            {application.slaDeadlineAt && (application.status === "PENDING" || application.status === "BLIND_REVIEW") && (
              <span className="flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-medium text-amber-800">
                <Clock3 className="h-4 w-4" />
                {t("sla.countdown.deadlineLabel", {
                  date: formatDateTime(application.slaDeadlineAt, i18n.resolvedLanguage),
                })}
                {slaRemaining && !slaRemaining.isOverdue && (
                  <span>
                    {" "}
                    •{" "}
                    {slaRemaining.isDueSoon
                      ? t("sla.countdown.dueSoon", { hours: slaRemaining.hoursRemaining })
                      : t("sla.countdown.remainingDays", { days: slaRemaining.daysRemaining })}
                  </span>
                )}
              </span>
            )}
          </div>

          {application.status === "SHORTLISTED" && (
            <div className="flex items-start gap-2.5 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs text-slate-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-[#0F3EA3]">{t("sla.candidateFeedback.shortlistedBannerTitle")}</p>
                <p className="mt-0.5">{t("sla.candidateFeedback.shortlistedBannerDesc")}</p>
              </div>
            </div>
          )}

          {(application.status === "OVERDUE" || application.isOverdue) && (
            <div className="flex items-start gap-2.5 rounded-lg border border-[#E7B008] bg-[#E7B008]/20 p-3 text-xs text-[#252D37]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">{t("sla.candidateFeedback.overdueBannerTitle")}</p>
                <p className="mt-0.5">{t("sla.candidateFeedback.overdueBannerDesc")}</p>
              </div>
            </div>
          )}

          {application.status === "EXPIRED_NO_RESPONSE" && (
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-300 bg-slate-100 p-3 text-xs text-slate-700">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
              <div>
                <p className="font-semibold text-slate-900">{t("sla.candidateFeedback.expiredBannerTitle")}</p>
                <p className="mt-0.5">{t("sla.candidateFeedback.expiredBannerDesc")}</p>
              </div>
            </div>
          )}

          {hasRejectionFeedback && (
            <div className="space-y-2 rounded-lg border border-red-200 bg-red-50/70 p-3.5 text-xs text-slate-800">
              <div className="flex items-center gap-1.5 font-semibold text-red-800">
                <MessageSquareQuote className="h-4 w-4 shrink-0" />
                <span>{t("sla.candidateFeedback.title")}</span>
              </div>
              {rejectionTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {rejectionTags.map((tag) => (
                    <Badge key={tag} variant="outline" className="border-red-200 bg-white text-red-800">
                      {t(`sla.rejectionTags.${tag}`, { defaultValue: tag })}
                    </Badge>
                  ))}
                </div>
              )}
              {application.rejectionNote && (
                <div className="pt-1">
                  <span className="font-semibold text-slate-700">{t("sla.candidateFeedback.noteLabel")}: </span>
                  <span className="whitespace-pre-wrap text-slate-700">{application.rejectionNote}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 lg:justify-end relative z-10 shrink-0" onClick={(e) => e.stopPropagation()}>
          {application.status === "IN_PROGRESS" && (
            <Button
              type="button"
              variant="cta"
              className="w-auto gap-1.5"
              onClick={() => navigate(`/jobs/${application.jobId}/micro-task`)}
            >
              <Play className="h-4 w-4" />
              {t("microTask.cta.resumeTask")}
            </Button>
          )}
          {application.status === "AWAITING_DEFENSE" && (
            <Button
              type="button"
              variant="cta"
              className="w-auto gap-1.5 bg-[#E7B008] text-[#252D37] hover:bg-[#F8CB44]"
              onClick={() => navigate(`/jobs/${application.jobId}/micro-task`)}
            >
              <MessageSquareQuote className="h-4 w-4" />
              {t("microTask.cta.answerDefense")}
            </Button>
          )}
          {application.appliedCvUrl && (
            <Button asChild variant="cta" className="w-auto">
              <a href={application.appliedCvUrl} target="_blank" rel="noreferrer">
                <FileText className="mr-2 h-4 w-4" />
                {t("candidateDashboard.sentCv")}
              </a>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
};

const FavoriteJobCard = ({
  job,
  onFavoriteChange,
}: {
  job: PublicJobPost;
  onFavoriteChange: (job: PublicJobPost, isFavorited: boolean) => void;
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const jobTypeLabel = getOptionLabel(JOB_TYPE_OPTIONS, job.type, t);
  const workModeLabel = getOptionLabel(WORK_MODE_OPTIONS, job.mode, t);
  const salaryLabel = job.salary ? formatSalaryRangeLabel(job.salary, job.currency, t) : "";
  const experienceLabel = getOptionLabel(defaultJobFilterOptions.experience, job.experience, t);

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/jobs/${job.id}`)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate(`/jobs/${job.id}`);
        }
      }}
      className="group relative overflow-hidden rounded-xl border bg-card p-5 shadow-soft transition-smooth hover:-translate-y-1 hover:shadow-medium cursor-pointer"
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary to-primary-light" />
      <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/10 transition-smooth group-hover:scale-125" />
      <div onClick={(e) => e.stopPropagation()} className="absolute right-4 top-4 z-10">
        <FavoriteJobButton
          jobId={job.id}
          isFavorited
          onFavoriteChange={onFavoriteChange}
        />
      </div>
      <div className="relative space-y-4 pr-12">
        <div className="flex flex-wrap gap-2">
          {jobTypeLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{jobTypeLabel}</Badge>}
          {salaryLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{salaryLabel}</Badge>}
          {workModeLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{workModeLabel}</Badge>}
          {experienceLabel && <Badge variant="secondary" className="rounded-full px-3 py-1">{experienceLabel}</Badge>}
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">{job.title || t("jobs.page.untitled")}</h2>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
            <BriefcaseBusiness className="h-4 w-4 text-primary" />
            {job.company || job.employerName || t("jobs.page.notProvided")}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
          {job.location && (
            <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1">
              <MapPin className="h-4 w-4 text-primary" />
              {job.location}
            </span>
          )}
          <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1">
            <Heart className="h-4 w-4 text-rose-600" />
            {t("candidateDashboard.favoriteCount", { count: job.favoriteCount ?? 0 })}
          </span>
        </div>
      </div>
    </article>
  );
};

const EmptyState = ({ type }: { type: "submitted" | "accepted" | "rejected" | "favorites" }) => {
  const { t } = useTranslation();
  const uiText = useSanityInterfaceText("/applications");

  const getIcon = () => {
    switch (type) {
      case "accepted":
        return <CheckCircle2 className="h-7 w-7" />;
      case "rejected":
        return <XCircle className="h-7 w-7 text-red-500" />;
      case "favorites":
        return <Heart className="h-7 w-7 text-rose-500" />;
      case "submitted":
      default:
        return <Clock3 className="h-7 w-7" />;
    }
  };

  const getTitle = () => {
    switch (type) {
      case "accepted":
        return t("candidateDashboard.emptyAcceptedTitle");
      case "rejected":
        return t("candidateDashboard.emptyRejectedTitle");
      case "favorites":
        return t("candidateDashboard.emptyFavoritesTitle");
      case "submitted":
      default:
        return uiText("applications.empty.submittedTitle", t("candidateDashboard.emptySubmittedTitle"));
    }
  };

  const getDesc = () => {
    switch (type) {
      case "accepted":
        return t("candidateDashboard.emptyAcceptedDesc");
      case "rejected":
        return t("candidateDashboard.emptyRejectedDesc");
      case "favorites":
        return t("candidateDashboard.emptyFavoritesDesc");
      case "submitted":
      default:
        return t("candidateDashboard.emptySubmittedDesc");
    }
  };

  return (
    <div className="py-12 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        {getIcon()}
      </div>
      <h2 className="text-xl font-bold text-foreground">
        {getTitle()}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        {getDesc()}
      </p>
      {(type === "submitted" || type === "favorites") && (
        <Button asChild variant="cta" className="mt-5 bg-primary text-primary-foreground hover:bg-primary-dark">
        <Link to="/jobs">{uiText("applications.empty.findJobsButton", t("candidateDashboard.findJobNow"))}</Link>
        </Button>
      )}
    </div>
  );
};

const LoadingState = () => (
  <div className="space-y-4">
    {[1, 2, 3].map((item) => (
      <div key={item} className="rounded-xl border bg-card p-5 shadow-soft">
        <Skeleton className="mb-4 h-5 w-32" />
        <Skeleton className="mb-2 h-7 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    ))}
  </div>
);

const Applications = () => {
  const { t } = useTranslation();
  const uiText = useSanityInterfaceText("/applications");
  const { token, user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<"submitted" | "accepted" | "rejected" | "favorites">("submitted");
  
  const [submittedPage, setSubmittedPage] = useState(1);
  const [submittedPageSize, setSubmittedPageSize] = useState(10);
  
  const [acceptedPage, setAcceptedPage] = useState(1);
  const [acceptedPageSize, setAcceptedPageSize] = useState(10);

  const [rejectedPage, setRejectedPage] = useState(1);
  const [rejectedPageSize, setRejectedPageSize] = useState(10);

  const [favoritePage, setFavoritePage] = useState(1);
  const [favoritePageSize, setFavoritePageSize] = useState(10);

  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["candidate-applications", token],
    queryFn: () => candidateApi.listApplications(token!),
    enabled: Boolean(token),
  });

  const {
    data: favoriteJobs = [],
    isLoading: isFavoritesLoading,
    isError: isFavoritesError,
    refetch: refetchFavorites,
  } = useQuery({
    queryKey: ["candidate-favorite-jobs", token],
    queryFn: () => candidateApi.listFavoriteJobs(token!),
    enabled: Boolean(token),
  });

  const { data: blindPassportOverview, isLoading: isPassportLoading, isError: isPassportError, refetch: refetchPassport } = useQuery({
    queryKey: ["blind-passport-overview", token],
    queryFn: () => blindPassportApi.getOverview(token!),
    enabled: Boolean(token && isCandidateRole(user?.role)),
  });

  const { submittedApplications, acceptedApplications, rejectedApplications } = useMemo(() => {
    const accepted = data.filter((application) => application.status === "ACCEPTED");
    const rejected = data.filter(
      (application) => application.status === "REJECTED" || application.status === "EXPIRED_NO_RESPONSE",
    );
    const submitted = data.filter(
      (application) =>
        application.status !== "ACCEPTED" &&
        application.status !== "REJECTED" &&
        application.status !== "EXPIRED_NO_RESPONSE",
    );
    return { submittedApplications: submitted, acceptedApplications: accepted, rejectedApplications: rejected };
  }, [data]);

  const paginatedSubmittedApplications = useMemo(
    () => paginateItems(submittedApplications, submittedPage, submittedPageSize),
    [submittedApplications, submittedPage, submittedPageSize],
  );

  const paginatedAcceptedApplications = useMemo(
    () => paginateItems(acceptedApplications, acceptedPage, acceptedPageSize),
    [acceptedApplications, acceptedPage, acceptedPageSize],
  );

  const paginatedRejectedApplications = useMemo(
    () => paginateItems(rejectedApplications, rejectedPage, rejectedPageSize),
    [rejectedApplications, rejectedPage, rejectedPageSize],
  );

  const paginatedFavoriteJobs = useMemo(
    () => paginateItems(favoriteJobs, favoritePage, favoritePageSize),
    [favoriteJobs, favoritePage, favoritePageSize],
  );

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isCandidateRole(user?.role)) return <Navigate to="/" replace />;

  const getListTitle = () => {
    switch (activeTab) {
      case "accepted":
        return t("candidateDashboard.acceptedListTitle");
      case "rejected":
        return t("candidateDashboard.rejectedListTitle");
      case "favorites":
        return t("candidateDashboard.favoritesListTitle");
      case "submitted":
      default:
        return uiText("applications.tabs.submitted", t("candidateDashboard.submittedListTitle"));

    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SanityPageSections routePath="/applications" placement="top" />
      <section className="hero-gradient text-white py-8 shadow-sm">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge variant="outline" className={`mb-3 px-5 py-2 text-sm ${getRoleBadgeDarkClassName(USER_ROLES.CANDIDATE)}`}>
                {t("role.CANDIDATE")}
              </Badge>
              <h1 className="text-3xl font-bold text-white">{t("candidateDashboard.title")}</h1>
              <p className="mt-2 text-sm text-blue-100/90">
                {uiText("applications.hero.description", t("candidateDashboard.description"))}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="w-auto gap-2 border-white/30 bg-white text-slate-900 shadow-sm hover:border-primary hover:bg-white hover:text-primary" onClick={() => { refetch(); refetchFavorites(); refetchPassport(); }} disabled={isLoading || isFavoritesLoading || isPassportLoading}>
                {isLoading || isFavoritesLoading || isPassportLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {t("common.refresh")}
              </Button>
            </div>
          </div>
        </div>
      </section>

      <SanityPageSections routePath="/applications" placement="afterHero" />

      <section className="container mx-auto space-y-6 px-4 py-8 max-w-6xl">
        <Card className="overflow-hidden border-blue-200 bg-white shadow-sm">
          <CardContent className="p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 space-y-3">
                {isPassportLoading ? (
                  <p role="status" className="text-xs text-muted-foreground">{t("network.loading")}</p>
                ) : isPassportError ? (
                  <p role="alert" className="text-xs text-destructive">{t("network.error")}</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={
                        blindPassportOverview?.activeBlindCv
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-300 bg-[#E7B008]/20 text-[#252D37]"
                      }
                    >
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                      {blindPassportOverview?.activeBlindCv
                        ? t("blindPassport.profileReadyCv", {
                            count: blindPassportOverview.activeBlindCv.redactedCount,
                          })
                        : t("blindPassport.profileMissingCv")}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-blue-200 bg-blue-50 text-[#0F3EA3]"
                    >
                      <Sparkles className="mr-1 h-3.5 w-3.5" />
                      {t("blindPassport.profileProofCount", {
                        count: (blindPassportOverview?.workProofs ?? []).filter(
                          (p) => p.status === "COMPLETED",
                        ).length,
                      })}
                    </Badge>
                  </div>
                )}
                <div className="space-y-1">
                  <h2 className="flex items-center gap-2 text-xl font-bold text-[#252D37]">
                    <ShieldCheck className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    {t("blindPassport.profileCardTitle")}
                  </h2>
                  <p className="max-w-2xl text-sm text-slate-600">{t("blindPassport.profileCardDesc")}</p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-700">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {t("blindPassport.profileFeaturePrivacy")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1">
                    <Award className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {t("blindPassport.profileFeatureProof")}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1">
                    <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    {t("blindPassport.profileFeatureApply")}
                  </span>
                </div>
              </div>
              <div className="shrink-0">
                <Button
                  size="lg"
                  className="w-full bg-[#2463EB] text-white hover:bg-[#0F3EA3] lg:w-auto"
                  asChild
                >
                  <Link to="/blind-passport">
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    {t("blindPassport.openStudioCta")}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{t("candidateDashboard.statsTitle")}</h2>
        <div className="flex flex-wrap gap-4">
          <Card
            className={`flex-1 min-w-[240px] cursor-pointer transition hover:shadow-md ${activeTab === "submitted" ? "border-primary" : ""}`}
            onClick={() => setActiveTab("submitted")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("applications.tabs.submitted", t("candidateDashboard.submitted"))}</CardTitle>
              <Clock3 className="h-5 w-5 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{submittedApplications.length}</div>
              <p className="text-xs text-muted-foreground">{t("candidateDashboard.submittedDesc")}</p>
            </CardContent>
          </Card>

          <Card
            className={`flex-1 min-w-[240px] cursor-pointer transition hover:shadow-md ${activeTab === "accepted" ? "border-primary" : ""}`}
            onClick={() => setActiveTab("accepted")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("applications.tabs.accepted", t("candidateDashboard.accepted"))}</CardTitle>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{acceptedApplications.length}</div>
              <p className="text-xs text-muted-foreground">{t("candidateDashboard.acceptedDesc")}</p>
            </CardContent>
          </Card>

          <Card
            className={`flex-1 min-w-[240px] cursor-pointer transition hover:shadow-md ${activeTab === "rejected" ? "border-primary" : ""}`}
            onClick={() => setActiveTab("rejected")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("applications.tabs.rejected", t("candidateDashboard.rejected"))}</CardTitle>
              <XCircle className="h-5 w-5 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{rejectedApplications.length}</div>
              <p className="text-xs text-muted-foreground">{t("candidateDashboard.rejectedDesc")}</p>
            </CardContent>
          </Card>

          <Card
            className={`flex-1 min-w-[240px] cursor-pointer transition hover:shadow-md ${activeTab === "favorites" ? "border-primary" : ""}`}
            onClick={() => setActiveTab("favorites")}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{uiText("applications.tabs.favorites", t("candidateDashboard.favorites"))}</CardTitle>
              <Heart className="h-5 w-5 text-rose-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{favoriteJobs.length}</div>
              <p className="text-xs text-muted-foreground">{t("candidateDashboard.favoritesDesc")}</p>
            </CardContent>
          </Card>
        </div>

        {isLoading || (activeTab === "favorites" && isFavoritesLoading) ? (
          <Card>
            <CardContent className="py-6">
              <LoadingState />
            </CardContent>
          </Card>
        ) : isError || (activeTab === "favorites" && isFavoritesError) ? (
          <div className="rounded-2xl border border-destructive/20 bg-destructive/10 p-6 text-destructive">
            <p className="font-semibold">{t("candidateDashboard.loadError")}</p>
            <Button variant="outline" className="mt-4 border-destructive text-destructive hover:border-destructive hover:bg-destructive hover:text-destructive-foreground" onClick={() => { refetch(); refetchFavorites(); }}>
              {t("candidateDashboard.tryAgain")}
            </Button>
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                {getListTitle()}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {activeTab === "submitted" && (
                submittedApplications.length ? (
                  <>
                    {paginatedSubmittedApplications.items.map((application) => (
                      <ApplicationCard key={application.id} application={application} />
                    ))}
                    <PaginationControls
                      page={paginatedSubmittedApplications.page}
                      totalPages={paginatedSubmittedApplications.totalPages}
                      onPageChange={setSubmittedPage}
                      pageSize={submittedPageSize}
                      onPageSizeChange={setSubmittedPageSize}
                    />
                  </>
                ) : (
                  <EmptyState type="submitted" />
                )
              )}

              {activeTab === "accepted" && (
                acceptedApplications.length ? (
                  <>
                    {paginatedAcceptedApplications.items.map((application) => (
                      <ApplicationCard key={application.id} application={application} />
                    ))}
                    <PaginationControls
                      page={paginatedAcceptedApplications.page}
                      totalPages={paginatedAcceptedApplications.totalPages}
                      onPageChange={setAcceptedPage}
                      pageSize={acceptedPageSize}
                      onPageSizeChange={setAcceptedPageSize}
                    />
                  </>
                ) : (
                  <EmptyState type="accepted" />
                )
              )}

              {activeTab === "rejected" && (
                rejectedApplications.length ? (
                  <>
                    {paginatedRejectedApplications.items.map((application) => (
                      <ApplicationCard key={application.id} application={application} />
                    ))}
                    <PaginationControls
                      page={paginatedRejectedApplications.page}
                      totalPages={paginatedRejectedApplications.totalPages}
                      onPageChange={setRejectedPage}
                      pageSize={rejectedPageSize}
                      onPageSizeChange={setRejectedPageSize}
                    />
                  </>
                ) : (
                  <EmptyState type="rejected" />
                )
              )}

              {activeTab === "favorites" && (
                favoriteJobs.length ? (
                  <>
                    {paginatedFavoriteJobs.items.map((job) => (
                      <FavoriteJobCard
                        key={job.id}
                        job={job}
                        onFavoriteChange={() => {
                          refetchFavorites();
                        }}
                      />
                    ))}
                    <PaginationControls
                      page={paginatedFavoriteJobs.page}
                      totalPages={paginatedFavoriteJobs.totalPages}
                      onPageChange={setFavoritePage}
                      pageSize={favoritePageSize}
                      onPageSizeChange={setFavoritePageSize}
                    />
                  </>
                ) : (
                  <EmptyState type="favorites" />
                )
              )}
            </CardContent>
          </Card>
        )}
      </section>
      <SanityPageSections routePath="/applications" placement="bottom" />
    </main>
  );
};

export default Applications;
