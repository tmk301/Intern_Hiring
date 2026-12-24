import { BackButton } from "@/components/ui/back-button";
import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNetwork } from "@/features/network/hooks";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Briefcase,
  CalendarDays,
  MapPin,
  Building2,
  Globe,
  Mail,
  Phone,
  Loader2,
  DollarSign,
  ClipboardList,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Code2,
  FileText,
  MessageSquareQuote,
  RotateCcw,
  Share2
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { isSafeGoogleMapsEmbedUrl } from "@/lib/urlSafety";
import { SafeMarkdownPreview } from "@/features/microtask/MicroTaskEditorPanel";
import { SanityPageSections } from "@/components/sanity/SanityPageSections";
import {
  jobApi,
  companyApi,
  candidateApi,
  type CandidateApplication,
  type PublicJobPost,
  type CompanyProfile
} from "@/lib/api";
import {
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
  defaultJobFilterOptions,
  formatSalaryRangeLabel
} from "@/components/jobs/jobFilterConfig";
import { FavoriteJobButton } from "@/components/jobs/FavoriteJobButton";
import { ApplyJobDialog } from "@/components/jobs/ApplyJobDialog";
import { BlindOneClickApplyDialog } from "@/components/jobs/BlindOneClickApplyDialog";
import { isApiError } from "@/api/client";
import { BlindModeBadge } from "@/components/jobs/BlindModeBadge";
import { CompanyLogo } from "@/components/CompanyLogo";
import { resolveEffectiveScreeningMode } from "@/api/blindPassport";
import { SlaReputationBadge } from "@/components/jobs/SlaReputationBadge";
import { formatFocusTagLabel } from "@/features/studio/studioTemplates";
import { formatCompanySize, formatDateOnly, getErrorMessage } from "@/lib/formatters";
import { useFavoriteJobs } from "@/hooks/useFavoriteJobs";
import { useTestMode } from "@/hooks/useTestMode";

const JobDetail: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { jobId } = useParams();
  const network = useNetwork();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, token } = useAuth();
  const { isJobFavorited, syncFavoriteInCache } = useFavoriteJobs();

  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [isBlindApplyOpen, setIsBlindApplyOpen] = useState(false);
  const [selectedCvId, setSelectedCvId] = useState<string>("");
  const [isApplying, setIsApplying] = useState(false);
  const [isResettingApp, setIsResettingApp] = useState(false);
  const testMode = useTestMode();

  const normalizedRole = user?.role?.toUpperCase();
  const canViewManagedJob = Boolean(token && (normalizedRole === "ADMIN" || normalizedRole === "MODERATOR"));

  const jobQueryKey = ["jobs", "detail", jobId, canViewManagedJob ? "managed" : "public"] as const;

  const {
    data: job = null,
    isLoading: loading,
    error: jobError,
  } = useQuery<PublicJobPost>({
    queryKey: jobQueryKey,
    queryFn: () =>
      canViewManagedJob && token
        ? jobApi.getManagedJobDetail(token, jobId!)
        : jobApi.getJobDetail(jobId!),
    enabled: Boolean(jobId),
  });

  const { data: company = null } = useQuery<CompanyProfile | null>({
    queryKey: ["companies", "byRecruiter", job?.recruiterId],
    queryFn: async () => {
      try {
        return await companyApi.getCompanyProfileByRecruiter(job!.recruiterId!);
      } catch {
        return null;
      }
    },
    enabled: Boolean(job?.recruiterId),
  });

  const { data: candidateApplications = [] } = useQuery<CandidateApplication[]>({
    queryKey: ["candidate-applications", token],
    queryFn: () => candidateApi.listApplications(token!),
    enabled: Boolean(token && normalizedRole === "CANDIDATE"),
  });

  const existingApplication = job
    ? candidateApplications.find((item) => String(item.jobId) === String(job.id) && item.status !== "REJECTED") ?? null
    : null;

  const errorMsg = jobError ? getErrorMessage(jobError, t("jobs.page.loadError")) : null;
  const isFavorited = job ? isJobFavorited(job.id) : false;
  const screeningMode = job
    ? resolveEffectiveScreeningMode(job.blindScreeningMode, job.blindModeEnabled)
    : "STANDARD_CV";
  const isBlindJob = screeningMode !== "STANDARD_CV";

  const handleFavoriteChange = (updatedJob: PublicJobPost, nextIsFavorited: boolean) => {
    syncFavoriteInCache(updatedJob, nextIsFavorited);
    queryClient.setQueryData<PublicJobPost>(jobQueryKey, updatedJob);
  };

  const handleOpenApplyModal = () => {
    if (!user || !token) {
      toast.info(t("jobs.apply.loginRequired"));
      navigate("/login");
      return;
    }
    if (user.role !== "CANDIDATE") {
      toast.error(t("jobs.apply.candidateOnly"));
      return;
    }
    if (existingApplication) {
      if (existingApplication.status === "IN_PROGRESS" || existingApplication.status === "AWAITING_DEFENSE") {
        navigate(`/jobs/${job!.id}/micro-task`);
      } else {
        navigate("/applications");
      }
      return;
    }
    if (screeningMode === "MICRO_TASK") {
      navigate(`/jobs/${job!.id}/micro-task`);
      return;
    }
    if (screeningMode === "BLIND_CV_WITH_VIVA" || screeningMode === "BLIND_CV_ONLY") {
      setIsBlindApplyOpen(true);
      return;
    }
    const defaultCv = user.cvList?.find((cv) => cv.isDefault) ?? user.cvList?.[0];
    setSelectedCvId(defaultCv?.id ?? "");
    setIsApplyOpen(true);
  };

  const submitApplication = async () => {
    if (!job || !selectedCvId || !token) return;

    setIsApplying(true);
    try {
      await candidateApi.applyJob(token, job.id, selectedCvId);
      toast.success(t("jobs.apply.success"));
      void queryClient.invalidateQueries({ queryKey: ["candidate-applications", token] });
      setIsApplyOpen(false);
      setSelectedCvId("");
    } catch (err: unknown) {
      toast.error(isApiError(err) && err.rawMessage ? err.rawMessage : getErrorMessage(err, t("jobs.apply.error")));
    } finally {
      setIsApplying(false);
    }
  };

  const handleResetApplicationForTest = async () => {
    if (!job || !token || isResettingApp) return;
    setIsResettingApp(true);
    try {
      await candidateApi.resetJobApplicationForTest(token, job.id);
      await queryClient.invalidateQueries({ queryKey: ["candidate-applications", token] });
      toast.success(t("testMode.resetApplicationSuccess"));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("testMode.resetApplicationError")));
    } finally {
      setIsResettingApp(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (errorMsg || !job) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <Card className="mx-auto max-w-md p-6">
          <h2 className="text-xl font-bold text-destructive mb-4">{t("toast.error")}</h2>
          <p className="text-slate-600 mb-6">
            {errorMsg === "jobs.page.loadError" ? t("jobs.page.loadError") : (errorMsg || t("jobs.page.emptyTitle"))}
          </p>
          <BackButton onClick={() => navigate(-1)} label={t("common.back")} />
        </Card>
      </div>
    );
  }

  const jobTypeLabel = job.type
    ? JOB_TYPE_OPTIONS.find((o) => o.value === job.type)?.labelKey
      ? t(JOB_TYPE_OPTIONS.find((o) => o.value === job.type)!.labelKey!)
      : job.type
    : "-";

  const salaryLabel = formatSalaryRangeLabel(job.salary, job.currency, t);

  const workModeLabel = job.mode
    ? WORK_MODE_OPTIONS.find((o) => o.value === job.mode)?.labelKey
      ? t(WORK_MODE_OPTIONS.find((o) => o.value === job.mode)!.labelKey!)
      : job.mode
    : "-";

  const expLabel = job.experience
    ? defaultJobFilterOptions.experience.find((o) => o.value === job.experience)?.labelKey
      ? t(defaultJobFilterOptions.experience.find((o) => o.value === job.experience)!.labelKey!)
      : job.experience
    : "-";

  const todayIso = new Date().toISOString().slice(0, 10);
  const isJobExpired = Boolean(job.applicationDeadline && job.applicationDeadline.slice(0, 10) < todayIso);
  const canShareToNetwork =
    network.enabled &&
    normalizedRole === "RECRUITER" &&
    String(job.recruiterId ?? "") === String(user?.id ?? "") &&
    job.status === "APPROVED" &&
    !job.hidden &&
    !job.deletedAt &&
    !isJobExpired;

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      <SanityPageSections routePath="/jobs/:jobId" placement="top" />
      {/* Top Banner and Header */}
      <section className="hero-gradient text-white py-8 shadow-sm">
        <div className="container mx-auto px-4">
          <BackButton onClick={() => navigate(-1)} label={t("common.back")} onDark className="-ml-2 mb-6" />

          <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl text-white">
                {job.title}
              </h1>
              <p className="text-lg font-medium text-blue-100/90">
                {company?.companyDisplayName || job.company || job.employerName || "-"}
              </p>
              {(job.location || job.applicationDeadline) && (
                <div className="flex flex-wrap gap-2 text-sm">
                  {job.location && <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700"><MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{job.location}</span>}
                  {job.applicationDeadline && <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-700"><CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{formatDateOnly(job.applicationDeadline, i18n.resolvedLanguage)}</span>}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {isBlindJob && (
                  <BlindModeBadge
                    screeningMode={screeningMode}
                    durationMinutes={job.microTask?.durationMinutes}
                    variant="onDark"
                  />
                )}
                <SlaReputationBadge
                  slaDays={job.slaDays}
                  slaMetrics={company?.slaMetrics ?? job.slaMetrics}
                  variant="onDark"
                />
                {job.type && <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{jobTypeLabel}</Badge>}
                {job.mode && <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{workModeLabel}</Badge>}
                {job.experience && <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{expLabel}</Badge>}
                {job.salary && <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{salaryLabel}</Badge>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 xl:max-w-[42%] xl:justify-end">
              {canShareToNetwork && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 gap-2 border-white/40 bg-white text-slate-900 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                  onClick={() => navigate(`/feed?job=${job.id}`)}
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  {t("network.shareJob")}
                </Button>
              )}
              {/* Apply Action block for candidates */}
              {(!user || user.role === "CANDIDATE") && (
                <>
                  {job && (
                    <FavoriteJobButton
                      jobId={job.id}
                      isFavorited={isFavorited}
                      onFavoriteChange={handleFavoriteChange}
                      className="h-11 w-11 border-white/30 bg-white/95"
                    />
                  )}
                  <Button
                    size="lg"
                    className={`h-11 max-w-full gap-2 border border-white/40 bg-white px-5 font-bold shadow-sm transition-colors ${existingApplication && existingApplication.status !== "IN_PROGRESS" && existingApplication.status !== "AWAITING_DEFENSE" ? "text-slate-900 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" : "text-primary hover:border-white hover:bg-primary hover:text-white"}`}
                    onClick={handleOpenApplyModal}
                  >
                    {isBlindJob && <ShieldCheck className="h-4 w-4 shrink-0" />}
                    {existingApplication?.status === "IN_PROGRESS"
                      ? t("microTask.cta.resumeTask")
                      : existingApplication?.status === "AWAITING_DEFENSE"
                        ? t("microTask.cta.answerDefense")
                        : existingApplication
                          ? t("microTask.cta.viewApplication")
                          : screeningMode === "MICRO_TASK"
                            ? t("microTask.cta.startTask")
                            : isBlindJob
                              ? t("blindPassport.oneClick.submitButton")
                              : t("jobs.apply.button")}
                  </Button>
                  {testMode && existingApplication && (
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      disabled={isResettingApp}
                      onClick={() => void handleResetApplicationForTest()}
                      className="h-11 max-w-full gap-2 border-white/40 bg-white px-4 font-semibold text-slate-900 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-800"
                    >
                      {isResettingApp ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      )}
                      {t("testMode.resetApplicationCta")}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>
      <SanityPageSections routePath="/jobs/:jobId" placement="afterHero" />

      {/* Main Grid Details */}
      <section className="container mx-auto px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* Left Side: Job Detail Content */}
          <div className="space-y-6">
            {(screeningMode === "BLIND_CV_WITH_VIVA" || screeningMode === "BLIND_CV_ONLY") && (
              <Card className="border-[#2463EB]/25 bg-white shadow-sm">
                <CardHeader className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-lg font-bold text-slate-950">
                      <ShieldCheck className="h-5 w-5 text-primary" />
                      {t(`hiringStudio.modes.${screeningMode}.title`)}
                    </CardTitle>
                    <BlindModeBadge screeningMode={screeningMode} variant="compact" />
                  </div>
                  <p className="text-sm text-slate-600">
                    {t(`hiringStudio.modes.${screeningMode}.desc`)}
                  </p>
                </CardHeader>
                <Separator />
                <CardContent className="space-y-4 pt-5 text-sm">
                  <ul className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-slate-700">
                    <li className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{t("blindPassport.oneClick.zeroLeakFooter")}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{t("blindMode.jobDetail.slaPromise", { days: job.slaDays ?? 7 })}</span>
                    </li>
                  </ul>
                  {job.evaluationFocusTags && job.evaluationFocusTags.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {t("cockpit.moderatorFocusTags")}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {job.evaluationFocusTags.map((tag) => (
                          <Badge
                            key={tag}
                            variant="outline"
                            className="border-blue-200 bg-blue-50 text-primary-dark"
                          >
                            {formatFocusTagLabel(tag, t)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {screeningMode === "MICRO_TASK" && job.microTask && (
              <Card className="border-[#2463EB]/25 bg-white shadow-sm">
                <CardHeader className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-lg font-bold text-slate-950">
                      <ShieldCheck className="h-5 w-5 text-primary" />
                      {t("blindMode.jobDetail.overviewTitle")}
                    </CardTitle>
                    <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary-dark">
                      <Clock className="mr-1.5 h-3.5 w-3.5" />
                      {t("blindMode.jobDetail.durationLabel", { minutes: job.microTask.durationMinutes })}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600">{t("blindMode.jobDetail.overviewSubtitle")}</p>
                </CardHeader>
                <Separator />
                <CardContent className="space-y-4 pt-5 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{job.microTask.title}</span>
                    <Badge variant="secondary" className="inline-flex items-center gap-1">
                      {job.microTask.taskFormat === "CODE_EDITOR" ? (
                        <Code2 className="h-3.5 w-3.5" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                      {job.microTask.taskFormat === "CODE_EDITOR"
                        ? t("blindMode.jobDetail.formatCodeEditor")
                        : t("blindMode.jobDetail.formatTextMarkdown")}
                    </Badge>
                    {job.microTask.codeLanguage && (
                      <Badge variant="outline" className="font-mono text-xs">
                        {job.microTask.codeLanguage}
                      </Badge>
                    )}
                  </div>

                  <ul className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-slate-700">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{t("blindMode.jobDetail.noCvNeeded")}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{t("blindMode.jobDetail.zeroLeakPromise")}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <MessageSquareQuote className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{t("blindMode.jobDetail.defenseNotice")}</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{t("blindMode.jobDetail.slaPromise", { days: job.slaDays ?? 7 })}</span>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            )}

            <Card className="border-slate-100 shadow-sm">
              <CardHeader>
                <CardTitle className="text-xl font-bold flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-primary" />
                  {t("common.description")}
                </CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="pt-6">
                <SafeMarkdownPreview
                  content={job.description || ""}
                  emptyMessage={t("jobs.page.emptyDescription")}
                />
              </CardContent>
            </Card>
          </div>

          {/* Right Side: Sidebar Info & Company Summary */}
          <div className="space-y-6">
            {/* Quick Job Details */}
            <Card className="border-slate-100 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <ClipboardList className="h-5 w-5 text-primary" />
                  {t("common.details")}
                </CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-5 space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-700 block">{t("admin.jobDialog.location")}</span>
                    <span className="text-slate-600">{job.location || "-"}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <DollarSign className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-700 block">{t("common.salary")}</span>
                    <span className="text-slate-600 font-medium">{salaryLabel}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CalendarDays className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-700 block">{t("jobs.page.applicationDeadline")}</span>
                    <span className="text-slate-600">{formatDateOnly(job.applicationDeadline, i18n.resolvedLanguage)}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold text-slate-700 block">{t("sla.companyCard.title")}</span>
                    <span className="text-slate-600">
                      {t("sla.companyCard.commitmentLabel", { days: job.slaDays ?? 7 })}
                    </span>
                  </div>
                </div>

                {job.createdAt && (
                  <div className="flex items-start gap-3">
                    <CalendarDays className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-semibold text-slate-700 block">{t("recruiter.jobs.createdAt")}</span>
                      <span className="text-slate-600">
                        {formatDateOnly(job.createdAt, i18n.resolvedLanguage)}
                      </span>
                    </div>
                  </div>
                )}

                {(job.employerEmail || job.employerName) && (
                  <>
                    <Separator />
                    <div className="space-y-2 pt-2">
                      <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {t("common.recruiter")}
                      </span>
                      {job.employerName && <div className="text-slate-700 font-medium">{job.employerName}</div>}
                      {job.employerEmail && (
                        <a href={`mailto:${job.employerEmail}`} className="text-primary underline flex items-center gap-1.5 break-all">
                          <Mail className="h-3.5 w-3.5" />
                          {job.employerEmail}
                        </a>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Company Profile Quick Summary */}
            {company && (
              <Card className="border-slate-100 shadow-sm overflow-hidden">
                {company.coverUrl && (
                  <div className="h-32 w-full bg-slate-100">
                    <img src={company.coverUrl} alt="" className="h-full w-full object-contain" />
                  </div>
                )}
                <CardContent className="p-5 space-y-4 text-sm relative">
                  <div className="flex gap-4 items-start">
                    {(company.logoUrl || company.partnerActive) && (
                      <div className="-mt-10 shrink-0">
                        <CompanyLogo url={company.logoUrl} isPartner={company.partnerActive} />
                      </div>
                    )}
                    <div className="pt-1">
                      <span className="flex flex-wrap items-center gap-1.5 font-bold text-slate-800 text-base leading-tight">
                        <span>{company.companyDisplayName || company.companyFullName}</span>
                      </span>
                      <span className="text-slate-500 text-xs">{company.companyFullName}</span>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <SlaReputationBadge
                      slaMetrics={company.slaMetrics ?? job.slaMetrics}
                      variant="detailed"
                    />
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                      <span className="text-slate-600">
                        {t("recruiterVerification.fields.companySize")}: {formatCompanySize(company.companySize, t)}
                      </span>
                    </div>

                    {company.companyPhone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="text-slate-600">{company.companyPhone}</span>
                      </div>
                    )}

                    {company.companyWebsite && (
                      <div className="flex items-center gap-2">
                        <Globe className="h-4 w-4 text-slate-400 shrink-0" />
                        <a
                          href={company.companyWebsite}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline truncate"
                        >
                          {company.companyWebsite}
                        </a>
                      </div>
                    )}
                  </div>

                  <Button
                    variant="outline"
                    className="w-full mt-2"
                    onClick={() => navigate(`/companies/${company.id}`)}
                  >
                    {t("profile.companyProfileTitle")}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Google Map Card */}
            {company && isSafeGoogleMapsEmbedUrl(company.mapUrl) && (
              <Card className="border-slate-100 shadow-sm overflow-hidden">
                <CardHeader className="py-4">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary" />
                    {t("profile.mapTitle")}
                  </CardTitle>
                </CardHeader>
                <Separator />
                <CardContent className="p-3">
                  <div className="w-full overflow-hidden rounded-md border bg-white p-0.5">
                    <iframe
                      src={company.mapUrl}
                      width="100%"
                      height="240"
                      style={{ border: 0 }}
                      allowFullScreen={true}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      title="Google Maps"
                      className="rounded"
                      sandbox="allow-scripts allow-same-origin allow-popups"
                    />
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </section>

      <ApplyJobDialog
        open={isApplyOpen}
        onOpenChange={(open) => {
          if (!open) {
            setIsApplyOpen(false);
            setSelectedCvId("");
          }
        }}
        cvList={user?.cvList ?? []}
        selectedCvId={selectedCvId}
        onSelectCv={setSelectedCvId}
        onSubmit={submitApplication}
        isSubmitting={isApplying}
        slaDays={job?.slaDays}
      />
      <BlindOneClickApplyDialog
        open={isBlindApplyOpen}
        onOpenChange={setIsBlindApplyOpen}
        job={job}
        onApplied={() => {
          void queryClient.invalidateQueries({ queryKey: ["candidate-applications", token] });
        }}
      />
      <SanityPageSections routePath="/jobs/:jobId" placement="bottom" />
    </main>
  );
};

export default JobDetail;
