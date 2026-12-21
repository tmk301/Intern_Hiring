import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Briefcase, CalendarDays, Loader2, MapPin, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { JobSearchFilters } from "@/components/jobs/JobSearchFilters";
import { jobApi, PublicJobPost, candidateApi } from "@/lib/api";
import {
  defaultManagedSiteConfig,
  loadManagedSiteConfig,
  type ManagedSiteConfig,
} from "@/lib/siteConfig";
import {
  emptyJobFilterValue,
  type JobFilterOption,
  type JobFilterOptions,
  type JobFilterValue,
  defaultJobFilterOptions,
  formatSalaryRangeLabel,
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
} from "@/components/jobs/jobFilterConfig";
import { getVietnamProvinceOptions, getVietnamWardOptions } from "@/lib/vietnamProvinces";
import { paginateItems } from "@/lib/pagination";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { SanityPageSections } from "@/components/sanity/SanityPageSections";
import { useSanityManagedInterface } from "@/lib/sanityInterfaceText";
import { FavoriteJobButton } from "@/components/jobs/FavoriteJobButton";
import { ApplyJobDialog } from "@/components/jobs/ApplyJobDialog";
import { BlindOneClickApplyDialog } from "@/components/jobs/BlindOneClickApplyDialog";
import { BlindModeBadge } from "@/components/jobs/BlindModeBadge";
import { resolveEffectiveScreeningMode } from "@/api/blindPassport";
import { SlaReputationBadge } from "@/components/jobs/SlaReputationBadge";
import { stripMarkdownToPlainText } from "@/lib/formatters";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { EmptyStateIcon } from "@/components/ui/empty-state-icon";
import { formatDateOnly, getErrorMessage } from "@/lib/formatters";
import { filterJobs, matchesDistrict, matchesWard } from "@/lib/jobFilters";
import { useFavoriteJobs } from "@/hooks/useFavoriteJobs";

const Jobs: React.FC = () => {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialKeyword = searchParams.get("keyword") ?? "";
  const [filterValue, setFilterValue] = useState<JobFilterValue>({
    ...emptyJobFilterValue,
    keyword: initialKeyword,
  });
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const { text: uiText, pageContent } = useSanityManagedInterface("/jobs");
  const { isJobFavorited, syncFavoriteInCache } = useFavoriteJobs();
  const [applyJobId, setApplyJobId] = useState<string | number | null>(null);
  const [blindApplyJob, setBlindApplyJob] = useState<PublicJobPost | null>(null);
  const [selectedCvId, setSelectedCvId] = useState<string>("");
  const [isApplying, setIsApplying] = useState(false);

  const [updateCoordJob, setUpdateCoordJob] = useState<PublicJobPost | null>(null);
  const [coords, setCoords] = useState({ lat: "", lng: "" });
  const [isUpdating, setIsUpdating] = useState(false);

  const [jobPage, setJobPage] = useState(1);
  const [jobPageSize, setJobPageSize] = useState(10);

  useEffect(() => {
    setFilterValue((current) => ({ ...current, keyword: initialKeyword }));
    setJobPage(1);
  }, [initialKeyword]);

  const { data: provinceOptions = [] } = useQuery<JobFilterOption[]>({
    queryKey: ["geo", "provinces"],
    queryFn: getVietnamProvinceOptions,
    staleTime: 10 * 60_000,
  });

  const { data: wardOptions = [] } = useQuery<JobFilterOption[]>({
    queryKey: ["geo", "wards", filterValue.city],
    queryFn: () => getVietnamWardOptions(filterValue.city),
    enabled: Boolean(filterValue.city),
    staleTime: 10 * 60_000,
  });

  const { data: managedConfig = defaultManagedSiteConfig } = useQuery<ManagedSiteConfig>({
    queryKey: ["siteConfig"],
    queryFn: loadManagedSiteConfig,
    staleTime: 5 * 60_000,
  });

  const {
    data: jobs = [],
    isLoading: loading,
    error: jobsError,
  } = useQuery<PublicJobPost[]>({
    queryKey: ["jobs", "public"],
    queryFn: () => jobApi.listJobs(),
  });

  const errorMessage = jobsError ? getErrorMessage(jobsError, t("jobs.page.loadError")) : null;

  const handleFilterChange = (nextValue: JobFilterValue) => {
    setFilterValue(nextValue);
    setJobPage(1);
  };

  const handleFavoriteChange = (updatedJob: PublicJobPost, isFavorited: boolean) => {
    syncFavoriteInCache(updatedJob, isFavorited);
    queryClient.setQueryData<PublicJobPost[]>(["jobs", "public"], (current = []) =>
      current.map((job) => (String(job.id) === String(updatedJob.id) ? updatedJob : job)),
    );
  };

  const filterOptions = useMemo<JobFilterOptions>(() => {
    if (provinceOptions.length === 0) return { ...managedConfig.filters, cities: [] };
    return {
      ...managedConfig.filters,
      cities: provinceOptions,
      districts: [],
      wards: wardOptions,
    };
  }, [managedConfig.filters, provinceOptions, wardOptions]);

  const filteredJobs = useMemo(() => {
    const baseFiltered = filterJobs(jobs, filterValue, filterOptions, t);
    const activeWard = filterValue.ward;
    const activeDistrict = filterValue.district;
    if (activeWard) {
      return [...baseFiltered].sort((a, b) => {
        const aMatch = matchesWard(a.location, activeWard, filterOptions.wards, t);
        const bMatch = matchesWard(b.location, activeWard, filterOptions.wards, t);
        if (aMatch && !bMatch) return -1;
        if (!aMatch && bMatch) return 1;
        return 0;
      });
    }
    if (activeDistrict) {
      return [...baseFiltered].sort((a, b) => {
        const aMatch = matchesDistrict(a.location, activeDistrict, filterOptions.districts, t);
        const bMatch = matchesDistrict(b.location, activeDistrict, filterOptions.districts, t);
        if (aMatch && !bMatch) return -1;
        if (!aMatch && bMatch) return 1;
        return 0;
      });
    }
    return baseFiltered;
  }, [jobs, filterValue, filterOptions, t]);

  const paginatedJobs = useMemo(
    () => paginateItems(filteredJobs, jobPage, jobPageSize),
    [filteredJobs, jobPage, jobPageSize],
  );

  const handleUpdateCoords = async () => {
    if (!updateCoordJob || !token) return;
    setIsUpdating(true);
    try {
      const updatedJob = await jobApi.updateJobCoordinates(token, updateCoordJob.id, Number(coords.lat), Number(coords.lng));
      queryClient.setQueryData<PublicJobPost[]>(["jobs", "public"], (currentJobs = []) =>
        currentJobs.map((job) => (String(job.id) === String(updatedJob.id) ? updatedJob : job)),
      );
      toast.success(t("jobs.toast.coordUpdateSuccess"));
      setUpdateCoordJob(null);
      setCoords({ lat: "", lng: "" });
    } catch {
      toast.error(t("jobs.toast.coordUpdateError"));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleOpenApplyModal = (job: PublicJobPost) => {
    if (!user || !token) {
      toast.info(t("jobs.toast.loginRequired"));
      navigate("/login");
      return;
    }
    if (user.role !== "CANDIDATE") {
      toast.error(t("jobs.toast.candidateOnly"));
      return;
    }
    const screeningMode = resolveEffectiveScreeningMode(job.blindScreeningMode, job.blindModeEnabled);
    if (screeningMode === "MICRO_TASK") {
      navigate(`/jobs/${job.id}/micro-task`);
      return;
    }
    if (screeningMode === "BLIND_CV_WITH_VIVA" || screeningMode === "BLIND_CV_ONLY") {
      setBlindApplyJob(job);
      return;
    }
    const defaultCv = user.cvList?.find((cv) => cv.isDefault) ?? user.cvList?.[0];
    setSelectedCvId(defaultCv?.id ?? "");
    setApplyJobId(job.id);
  };

  const activeApplyJob = useMemo(
    () => (applyJobId ? jobs.find((item) => String(item.id) === String(applyJobId)) ?? null : null),
    [applyJobId, jobs],
  );

  const submitApplication = async () => {
    if (!applyJobId || !selectedCvId || !token) return;
    setIsApplying(true);
    try {
      await candidateApi.applyJob(token, applyJobId, selectedCvId);
      toast.success(t("jobs.toast.applySuccess"));
      setApplyJobId(null);
      setSelectedCvId("");
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("jobs.apply.error")));
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SanityPageSections routePath="/jobs" placement="top" />
      {pageContent.heroVisible !== false && <section
        className="hero-gradient text-white py-8 shadow-sm"
        style={pageContent.heroBackgroundColor ? {background: String(pageContent.heroBackgroundColor)} : undefined}
      >
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl text-white" style={{color: String(pageContent.heroTextColor || "#ffffff")}}>{uiText("jobs.page.title", t("jobs.page.title"))}</h1>
          <p className="mt-2 max-w-3xl text-sm text-blue-100/90" style={{color: String(pageContent.heroTextColor || "#ffffff")}}>{uiText("jobs.page.description", t("jobs.page.description"))}</p>
        </div>
      </section>}

      <SanityPageSections routePath="/jobs" placement="afterHero" />

      {(pageContent.filtersVisible !== false || pageContent.resultsVisible !== false) && <section className="container mx-auto space-y-6 px-4 py-8" style={{backgroundColor: pageContent.contentBackgroundColor ? String(pageContent.contentBackgroundColor) : undefined}}>
        {pageContent.filtersVisible !== false && <JobSearchFilters
          options={filterOptions}
          value={filterValue}
          onChange={handleFilterChange}
          onReset={() => handleFilterChange({ ...emptyJobFilterValue })}
        />}

        {pageContent.resultsVisible !== false && <div id="ket-qua-tim-kiem" className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-950">
            {uiText("jobs.page.resultsTitle", t("jobs.page.resultsTitle"))} ({filteredJobs.length})
          </h2>
        </div>
        {loading ? (
          <Card>
            <CardContent className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </CardContent>
          </Card>
        ) : errorMessage ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-destructive">
              {errorMessage === "jobs.page.loadError" ? t("jobs.page.loadError") : errorMessage}
            </CardContent>
          </Card>
        ) : filteredJobs.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <EmptyStateIcon />
              <h3 className="font-semibold text-slate-950">{uiText("jobs.page.emptyTitle", t("jobs.page.emptyTitle"))}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{uiText("jobs.page.emptyDescription", t("jobs.page.emptyDescription"))}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 min-h-[400px]">
              {paginatedJobs.items.map((job) => {
                const screeningMode = resolveEffectiveScreeningMode(job.blindScreeningMode, job.blindModeEnabled);
                const isBlindJob = screeningMode !== "STANDARD_CV";
                return (
                <Card
                  key={job.id}
                  className="group relative overflow-hidden flex flex-col h-full hover:shadow-medium shadow-soft border bg-card transition-smooth hover:-translate-y-1"
                  style={{
                    backgroundColor: pageContent.jobCardBackgroundColor ? String(pageContent.jobCardBackgroundColor) : undefined,
                    borderColor: pageContent.jobCardBorderColor ? String(pageContent.jobCardBorderColor) : undefined,
                  }}
                >
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary to-primary-light" />
                  <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/10 transition-smooth group-hover:scale-125" />
                  <div
                    className="relative cursor-pointer flex flex-col flex-1"
                    onClick={() => navigate(`/jobs/${job.id}`)}
                  >
                    <CardHeader className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <CardTitle className="text-xl leading-snug" style={{color: pageContent.jobCardTitleColor ? String(pageContent.jobCardTitleColor) : undefined}}>{job.title || t("jobs.page.untitled")}</CardTitle>
                          <p className="mt-1 text-sm font-medium text-slate-700" style={{color: pageContent.jobCardTextColor ? String(pageContent.jobCardTextColor) : undefined}}>
                            {job.company || job.employerName || t("jobs.page.notProvided")}
                          </p>
                        </div>
                        <FavoriteJobButton
                          jobId={job.id}
                          isFavorited={isJobFavorited(job.id)}
                          onFavoriteChange={handleFavoriteChange}
                          className="shrink-0 relative z-10"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2.5 text-sm text-muted-foreground">
                        {job.location && (
                          <span className="flex items-start gap-1.5 rounded-2xl bg-secondary px-3 py-1 leading-snug">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>{job.location}</span>
                          </span>
                        )}
                        {job.createdAt && (
                          <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1">
                            <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
                            <span>{formatDateOnly(job.createdAt, i18n.resolvedLanguage)}</span>
                          </span>
                        )}
                        {job.applicationDeadline && (
                          <span className="flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1">
                            <CalendarDays className="h-4 w-4 shrink-0 text-primary" />
                            <span>{uiText("jobs.page.applicationDeadline", t("jobs.page.applicationDeadline"))}: {formatDateOnly(job.applicationDeadline, i18n.resolvedLanguage)}</span>
                          </span>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 flex-1">
                      <div className="flex flex-wrap gap-2">
                        {isBlindJob && (
                          <BlindModeBadge
                            screeningMode={screeningMode}
                            durationMinutes={job.microTask?.durationMinutes}
                          />
                        )}
                        <SlaReputationBadge
                          slaDays={job.slaDays}
                          slaMetrics={job.slaMetrics}
                          variant="compact"
                        />
                        {job.type && <Badge variant="outline" className="rounded-full border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700">{JOB_TYPE_OPTIONS.find(o => o.value === job.type)?.labelKey ? t(JOB_TYPE_OPTIONS.find(o => o.value === job.type)!.labelKey!) : job.type}</Badge>}
                        {job.mode && <Badge variant="outline" className="rounded-full border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700">{WORK_MODE_OPTIONS.find(o => o.value === job.mode)?.labelKey ? t(WORK_MODE_OPTIONS.find(o => o.value === job.mode)!.labelKey!) : job.mode}</Badge>}
                        {job.experience && <Badge variant="outline" className="rounded-full border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700">{defaultJobFilterOptions.experience.find(o => o.value === job.experience)?.labelKey ? t(defaultJobFilterOptions.experience.find(o => o.value === job.experience)!.labelKey!) : job.experience}</Badge>}
                        {job.salary && <Badge variant="outline" className="rounded-full border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-700">{formatSalaryRangeLabel(job.salary, job.currency, t)}</Badge>}
                      </div>
                      {job.description && (
                        <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600" style={{color: pageContent.jobCardTextColor ? String(pageContent.jobCardTextColor) : undefined}}>
                          {stripMarkdownToPlainText(job.description)}
                        </p>
                      )}
                    </CardContent>
                  </div>
                  
                  {/* MỚI THÊM: Nút nộp đơn */}
                  {(!user || user.role === "CANDIDATE") && (
                    <CardFooter className="relative bg-slate-50/50 border-t p-4 flex justify-end z-10">
                      <Button
                        variant="cta"
                        className="bg-primary text-primary-foreground hover:bg-primary-dark w-auto gap-1.5 px-5"
                        style={{
                          backgroundColor: pageContent.applyButtonBackgroundColor ? String(pageContent.applyButtonBackgroundColor) : undefined,
                          color: pageContent.applyButtonTextColor ? String(pageContent.applyButtonTextColor) : undefined,
                        }}
                        onClick={() => handleOpenApplyModal(job)}
                      >
                        {isBlindJob && <ShieldCheck className="h-4 w-4 shrink-0" />}
                        {screeningMode === "MICRO_TASK"
                          ? t("microTask.cta.startTask")
                          : isBlindJob
                            ? t("blindPassport.oneClick.submitButton")
                            : uiText("jobs.apply.button", t("jobs.apply.button"))}
                      </Button>
                    </CardFooter>
                  )}
                </Card>
                );
              })}
            </div>
            <PaginationControls
              page={jobPage}
              totalPages={paginatedJobs.totalPages}
              onPageChange={setJobPage}
              pageSize={jobPageSize}
              onPageSizeChange={setJobPageSize}
            />
          </div>
        )}
        </div>}
      </section>}

      <ApplyJobDialog
        open={Boolean(applyJobId)}
        onOpenChange={(open) => {
          if (!open) {
            setApplyJobId(null);
            setSelectedCvId("");
          }
        }}
        cvList={user?.cvList ?? []}
        selectedCvId={selectedCvId}
        onSelectCv={setSelectedCvId}
        onSubmit={submitApplication}
        isSubmitting={isApplying}
        slaDays={activeApplyJob?.slaDays}
      />

      <BlindOneClickApplyDialog
        open={Boolean(blindApplyJob)}
        onOpenChange={(open) => {
          if (!open) setBlindApplyJob(null);
        }}
        job={blindApplyJob}
      />

      <Dialog open={!!updateCoordJob} onOpenChange={(open) => !open && setUpdateCoordJob(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("jobs.toast.coordUpdateSuccess")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Input
              placeholder="Latitude (x)"
              value={coords.lat}
              onChange={(e) => setCoords((prev) => ({ ...prev, lat: e.target.value }))}
            />
            <Input
              placeholder="Longitude (y)"
              value={coords.lng}
              onChange={(e) => setCoords((prev) => ({ ...prev, lng: e.target.value }))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUpdateCoordJob(null)}>{t("common.cancel")}</Button>
            <Button onClick={handleUpdateCoords} disabled={isUpdating}>
              {isUpdating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SanityPageSections routePath="/jobs" placement="bottom" />
    </main>
  );
};
export default Jobs;
