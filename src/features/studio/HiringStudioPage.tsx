import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BookmarkPlus,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Eye,
  FileText,
  Loader2,
  Lock,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import {
  CURRENCY_OPTIONS,
  JOB_TYPE_OPTIONS,
  SALARY_RANGE_OPTIONS,
  WORK_MODE_OPTIONS,
  defaultJobFilterOptions,
  formatSalaryRangeLabel,
} from "@/components/jobs/jobFilterConfig";
import {
  isSlaPostingBlockedError,
  isUserMember,
  recruiterApi,
  resolveEffectiveScreeningMode,
  type BlindScreeningMode,
  type CompanyProfile,
  type RecruiterJobPayload,
  type RecruiterSlaStatusResponse,
  type RecruiterStudioOverviewResponse,
  type StudioTemplateResponse,
} from "@/lib/api";
import { parseJsonArray, getErrorMessage } from "@/lib/formatters";
import { MicroTaskFormFields } from "@/features/recruiter/MicroTaskFormFields";
import {
  buildMicroTaskRequest,
  emptyMicroTaskFormState,
  microTaskConfigToFormState,
  type MicroTaskFormState,
} from "@/features/recruiter/microTaskFormUtils";
import { StudioBlockEditor } from "@/features/studio/StudioBlockEditor";
import { StudioLivePreview } from "@/features/studio/StudioLivePreview";
import { BlindGlossarySection } from "@/components/jobs/BlindGlossarySection";
import { SlaCommitmentBadge } from "@/components/jobs/SlaCommitmentBadge";
import {
  DEFAULT_FOCUS_TAG_PRESETS,
  SCREENING_MODES,
  formatFocusTagLabel,
} from "@/features/studio/studioTemplates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BackButton } from "@/components/ui/back-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type CompanyAddressRecord = {
  headOffice?: string;
  province?: string;
  district?: string;
  detail?: string;
  isDefault?: boolean;
};

const getTodayInputValue = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getDefaultDeadlineValue = () => {
  const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const y = future.getFullYear();
  const m = String(future.getMonth() + 1).padStart(2, "0");
  const d = String(future.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatAddressRecord = (addr: CompanyAddressRecord) =>
  [addr.headOffice, addr.detail, addr.district, addr.province]
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .join(", ");

const HiringStudioPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { jobId } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const isEditMode = Boolean(jobId);

  const [loadingInit, setLoadingInit] = useState(true);
  const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null);
  const [slaStatus, setSlaStatus] = useState<RecruiterSlaStatusResponse | null>(null);
  const [studioOverview, setStudioOverview] = useState<RecruiterStudioOverviewResponse | null>(null);
  const isPartner = studioOverview?.partnerActive ?? isUserMember(user);

  const [aiBrief, setAiBrief] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiMicroTaskGenerating, setAiMicroTaskGenerating] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [deadline, setDeadline] = useState(getDefaultDeadlineValue());
  const [jobType, setJobType] = useState("Internship");
  const [workMode, setWorkMode] = useState("Hybrid");
  const [experience, setExperience] = useState("no-experience");
  const [currency, setCurrency] = useState("VND");
  const [salaryRange, setSalaryRange] = useState("under-5m");
  const [description, setDescription] = useState("");
  const [screeningMode, setScreeningMode] = useState<BlindScreeningMode>("BLIND_CV_WITH_VIVA");
  const [slaDays, setSlaDays] = useState(5);
  const [focusTags, setFocusTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState("");
  const [microTaskForm, setMicroTaskForm] = useState<MicroTaskFormState>({
    ...emptyMicroTaskFormState,
    blindModeEnabled: true,
  });

  const companyName = companyProfile?.companyDisplayName || companyProfile?.companyFullName || "";
  const recruiterName = useMemo(
    () => [user?.lastName, user?.firstName].filter(Boolean).join(" ").trim() || user?.email || "",
    [user?.email, user?.firstName, user?.lastName],
  );

  const branchOptions = useMemo(() => {
    if (!companyProfile) return [];
    const parsed = parseJsonArray<CompanyAddressRecord>(companyProfile.addresses)
      .map((addr) => ({
        value: formatAddressRecord(addr),
        isDefault: Boolean(addr.isDefault),
      }))
      .filter((opt) => opt.value.length > 0);
    if (parsed.length > 0) return parsed;
    const billing = companyProfile.billingAddress?.trim();
    return billing ? [{ value: billing, isDefault: true }] : [];
  }, [companyProfile]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoadingInit(true);

    Promise.allSettled([
      recruiterApi.getCompanyProfile(token),
      recruiterApi.getSlaStatus(token),
      jobId ? recruiterApi.listJobs(token, false) : Promise.resolve([]),
      recruiterApi.getStudioOverview(token),
    ])
      .then(([companyRes, slaRes, jobsRes, studioRes]) => {
        if (!active) return;

        if (studioRes.status === "fulfilled") {
          setStudioOverview(studioRes.value);
        }

        if (companyRes.status === "fulfilled") {
          setCompanyProfile(companyRes.value);
          const parsedAddresses = parseJsonArray<CompanyAddressRecord>(companyRes.value.addresses)
            .map((addr) => ({ value: formatAddressRecord(addr), isDefault: Boolean(addr.isDefault) }))
            .filter((opt) => opt.value.length > 0);
          const defaultBranch =
            parsedAddresses.find((opt) => opt.isDefault)?.value ||
            parsedAddresses[0]?.value ||
            companyRes.value.billingAddress ||
            "";
          if (!jobId && defaultBranch) {
            setLocation(defaultBranch);
          }
        }

        if (slaRes.status === "fulfilled") {
          setSlaStatus(slaRes.value);
        }

        if (jobId && jobsRes.status === "fulfilled") {
          const found = jobsRes.value.find((j) => String(j.id) === String(jobId));
          if (found) {
            setTitle(found.title || "");
            setLocation(found.location || "");
            setDeadline(found.applicationDeadline || getDefaultDeadlineValue());
            setJobType(found.type || "Internship");
            setWorkMode(found.mode || "Hybrid");
            setExperience(found.experience || "no-experience");
            setCurrency(found.currency || "VND");
            setSalaryRange(found.salary || "under-5m");
            setDescription(found.description || "");
            const effectiveMode = resolveEffectiveScreeningMode(
              found.blindScreeningMode,
              found.blindModeEnabled,
            );
            setScreeningMode(effectiveMode === "STANDARD_CV" ? "BLIND_CV_ONLY" : effectiveMode);
            setSlaDays(found.slaDays ?? 7);
            if (Array.isArray(found.evaluationFocusTags) && found.evaluationFocusTags.length > 0) {
              setFocusTags(found.evaluationFocusTags);
            }
            setMicroTaskForm(
              microTaskConfigToFormState(
                found.slaDays,
                effectiveMode === "MICRO_TASK",
                found.microTask,
              ),
            );
          }
        }
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
    };
  }, [jobId, token]);

  const handleGenerateAiDraft = async (overrideBrief?: string) => {
    const promptText = (overrideBrief ?? aiBrief).trim();
    if (!promptText || !token) return;
    if (overrideBrief) setAiBrief(overrideBrief);

    setAiGenerating(true);
    try {
      const lang = i18n.resolvedLanguage?.startsWith("vi") ? "vi" : "en";
      const draft = await recruiterApi.generateAiJobDraft(token, promptText, lang);
      setTitle(draft.title);
      setDescription(draft.description);
      setJobType(draft.jobType || "Internship");
      setWorkMode(draft.workMode || "Hybrid");
      setExperience(draft.experience || "no-experience");
      setSalaryRange(draft.salaryRange || "under-5m");
      setCurrency(draft.currency || "VND");
      setScreeningMode(
        draft.blindScreeningMode && draft.blindScreeningMode !== "STANDARD_CV"
          ? draft.blindScreeningMode
          : "BLIND_CV_WITH_VIVA",
      );
      setSlaDays(Math.max(3, Math.min(14, draft.slaDays || 5)));
      if (Array.isArray(draft.evaluationFocusTags) && draft.evaluationFocusTags.length > 0) {
        setFocusTags(draft.evaluationFocusTags);
      }
      setStudioOverview((prev) =>
        prev ? { ...prev, aiDraftsUsed30d: prev.aiDraftsUsed30d + 1 } : prev,
      );
      toast.success(t("hiringStudio.aiDraftSuccess"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("hiringStudio.aiDraftError")));
    } finally {
      setAiGenerating(false);
    }
  };

  const handleGenerateAiMicroTask = async () => {
    if (!token) return;
    if (!isPartner) {
      toast.info(t("partnerPerks.partnerOnlyToast"));
      navigate("/purchase");
      return;
    }
    const roleTitle = title.trim() || aiBrief.trim();
    if (!roleTitle) {
      toast.error(t("hiringStudio.validationMissingFields"));
      return;
    }
    setAiMicroTaskGenerating(true);
    try {
      const lang = i18n.resolvedLanguage?.startsWith("vi") ? "vi" : "en";
      const generated = await recruiterApi.generateAiMicroTask(token, {
        jobTitle: roleTitle,
        description,
        evaluationFocusTags: focusTags,
        language: lang,
      });
      setMicroTaskForm({
        slaDays,
        blindModeEnabled: true,
        title: generated.title,
        taskFormat: generated.taskFormat,
        codeLanguage: generated.codeLanguage || "TypeScript",
        durationMinutes: generated.durationMinutes,
        prompt: generated.prompt,
        starterCode: generated.starterCode || "",
        fallbackDefenseQuestion: generated.fallbackDefenseQuestion,
        evaluationRubric: generated.evaluationRubric || "",
      });
      toast.success(t("partnerPerks.aiMicroTaskSuccess"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("hiringStudio.aiDraftError")));
    } finally {
      setAiMicroTaskGenerating(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!token) return;
    if (!isPartner) {
      toast.info(t("partnerPerks.partnerOnlyToast"));
      navigate("/purchase");
      return;
    }
    const name = templateNameInput.trim() || title.trim();
    if (!name) return;
    setSavingTemplate(true);
    try {
      const created = await recruiterApi.createStudioTemplate(token, {
        templateName: name,
        title,
        experience,
        currency,
        salaryRange,
        jobType,
        workMode,
        blindScreeningMode: screeningMode,
        slaDays,
        evaluationFocusTags: focusTags,
        descriptionMarkdown: description,
      });
      setStudioOverview((prev) =>
        prev ? { ...prev, templates: [created, ...prev.templates] } : prev,
      );
      setTemplateNameInput("");
      setTemplatesOpen(true);
      toast.success(t("partnerPerks.templateSavedToast"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("partnerPerks.templateSaveError")));
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleApplyTemplate = (tpl: StudioTemplateResponse) => {
    if (tpl.title != null) setTitle(tpl.title);
    if (tpl.experience != null) setExperience(tpl.experience);
    if (tpl.currency != null) setCurrency(tpl.currency);
    if (tpl.salaryRange != null) setSalaryRange(tpl.salaryRange);
    if (tpl.jobType) setJobType(tpl.jobType);
    if (tpl.workMode) setWorkMode(tpl.workMode);
    if (tpl.blindScreeningMode && tpl.blindScreeningMode !== "STANDARD_CV") {
      setScreeningMode(tpl.blindScreeningMode);
    }
    if (tpl.slaDays >= 3 && tpl.slaDays <= 14) setSlaDays(tpl.slaDays);
    setFocusTags(tpl.evaluationFocusTags ?? []);
    setDescription(tpl.descriptionMarkdown ?? "");
    toast.success(t("partnerPerks.templateAppliedToast", { name: tpl.templateName }));
  };

  const handleDeleteTemplate = async (templateId: number) => {
    if (!token) return;
    try {
      await recruiterApi.deleteStudioTemplate(token, templateId);
      setStudioOverview((prev) =>
        prev
          ? { ...prev, templates: prev.templates.filter((item) => item.id !== templateId) }
          : prev,
      );
      toast.success(t("partnerPerks.templateDeletedToast"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("partnerPerks.templateSaveError")));
    }
  };

  const toggleFocusTag = (tag: string) => {
    setFocusTags((prev) => {
      if (prev.includes(tag)) {
        return prev.filter((item) => item !== tag);
      }
      if (prev.length >= 8) return prev;
      return [...prev, tag];
    });
  };

  const addCustomTag = () => {
    const trimmed = customTagInput.trim();
    if (!trimmed || focusTags.includes(trimmed) || focusTags.length >= 8) return;
    setFocusTags((prev) => [...prev, trimmed]);
    setCustomTagInput("");
  };

  const handlePublish = async () => {
    if (!token) return;
    if (!title.trim() || !location.trim() || !deadline.trim() || !jobType.trim() || !description.trim()) {
      toast.error(t("hiringStudio.validationMissingFields"));
      return;
    }

    if (screeningMode === "MICRO_TASK") {
      if (
        !microTaskForm.title.trim() ||
        !microTaskForm.prompt.trim() ||
        !microTaskForm.fallbackDefenseQuestion.trim()
      ) {
        toast.error(t("blindMode.form.validationRequired"));
        return;
      }
    }

    const payload: RecruiterJobPayload = {
      title: title.trim(),
      company: companyName,
      employerName: recruiterName,
      location: location.trim(),
      type: jobType,
      salary: salaryRange,
      currency,
      mode: workMode,
      experience,
      applicationDeadline: deadline,
      description: description.trim(),
      slaDays,
      blindModeEnabled: screeningMode !== "STANDARD_CV",
      blindScreeningMode: screeningMode,
      evaluationFocusTags: focusTags,
      microTask:
        screeningMode === "MICRO_TASK"
          ? buildMicroTaskRequest({ ...microTaskForm, blindModeEnabled: true, slaDays })
          : null,
    };

    setSubmitting(true);
    try {
      if (isEditMode && jobId) {
        await recruiterApi.updateJob(token, jobId, payload);
        toast.success(t("recruiter.toast.updateSuccess"));
      } else {
        await recruiterApi.createJob(token, payload);
        toast.success(t("recruiter.toast.createSuccess"));
      }
      navigate("/recruiter");
    } catch (error: unknown) {
      if (isSlaPostingBlockedError(error)) {
        toast.error(error.message || t("sla.recruiterBanner.blockedTitle"));
      } else {
        toast.error(getErrorMessage(error, t("recruiter.toast.createError")));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const publishDisabled =
    submitting ||
    loadingInit ||
    !companyProfile ||
    (!isEditMode && Boolean(slaStatus?.postingBlockedBySla));

  const renderComposePane = () => (
    <div className="space-y-6 p-4 sm:p-6">
      {!loadingInit && !companyProfile && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E7B008] bg-[#E7B008]/20 p-4 text-sm text-foreground">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("recruiter.form.companyProfileRequired")}</span>
        </div>
      )}

      {!isEditMode && slaStatus?.postingBlockedBySla && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("sla.recruiterBanner.postingLockedHint")}</span>
        </div>
      )}

      {/* AI Co-Pilot Brief */}
      <div className="space-y-3 rounded-xl border border-[#2463EB]/30 bg-[#2463EB]/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-primary-dark">{t("hiringStudio.aiBriefTitle")}</h2>
          </div>
          {isPartner ? (
            <Badge className="border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700">
              <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
              {t("partnerPerks.aiUnlimitedBadge")}
            </Badge>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/purchase")}
              className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-[#E7B008]/20 px-2.5 py-0.5 text-[11px] font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-white"
            >
              <span>
                {t("partnerPerks.aiQuotaBadge", {
                  used: studioOverview?.aiDraftsUsed30d ?? 0,
                  limit: studioOverview?.aiDraftsLimit30d ?? 3,
                })}
              </span>
            </button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t("hiringStudio.aiBriefSubtitle")}</p>
        <Textarea
          value={aiBrief}
          onChange={(e) => setAiBrief(e.target.value)}
          placeholder={t("hiringStudio.aiBriefPlaceholder")}
          className="min-h-[72px] bg-white text-sm"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(["backend", "frontend", "marketing"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => handleGenerateAiDraft(t(`hiringStudio.starterPrompts.${key}`))}
                disabled={aiGenerating}
                className="rounded-full border border-[#2463EB]/25 bg-white px-2.5 py-1 text-[11px] font-medium text-primary-dark transition-colors hover:border-primary hover:bg-primary hover:text-white disabled:cursor-wait disabled:opacity-50"
              >
                + {t(`hiringStudio.starterPrompts.${key}`)}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => handleGenerateAiDraft()}
            disabled={aiGenerating || !aiBrief.trim()}
            className="w-auto gap-1.5 bg-[#2463EB] px-4 text-white hover:bg-[#0F3EA3]"
          >
            {aiGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {aiGenerating ? t("hiringStudio.aiGenerating") : t("hiringStudio.aiGenerateButton")}
          </Button>
        </div>
      </div>

      {/* Saved Company Templates Bar (Partner Perk) */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            {isPartner ? (
              <BookmarkPlus className="h-4 w-4 text-primary" aria-hidden="true" />
            ) : (
              <Lock className="h-4 w-4 text-slate-500" aria-hidden="true" />
            )}
            <span>{t("partnerPerks.templatesTitle")}</span>
          </div>
          {!isPartner && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => navigate("/purchase")}
              className="h-7 w-auto border-[#2463EB]/30 px-3 text-xs text-primary-dark hover:bg-primary hover:text-white"
            >
              {t("partnerPerks.upgradePartnerShort")}
            </Button>
          )}
        </div>
        {isPartner ? (
          <div className="space-y-2.5">
            <p className="text-xs leading-relaxed text-slate-500">{t("partnerPerks.templateHelp")}</p>
            <div className="flex flex-wrap gap-2">
              <Input
                value={templateNameInput}
                onChange={(e) => setTemplateNameInput(e.target.value)}
                placeholder={t("partnerPerks.templateNamePlaceholder")}
                className="h-9 min-w-[min(100%,12rem)] flex-1 bg-white text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSaveTemplate()}
                disabled={savingTemplate || (!templateNameInput.trim() && !title.trim())}
                className="w-auto shrink-0 gap-1 bg-primary px-3 text-white hover:bg-primary-dark"
              >
                {savingTemplate ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                ) : (
                  <BookmarkPlus className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                )}
                {t("partnerPerks.saveTemplateCta")}
              </Button>
            </div>
            {(studioOverview?.templates ?? []).length > 0 && (
              <Collapsible open={templatesOpen} onOpenChange={setTemplatesOpen} className="space-y-2">
              <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-md py-1 text-left text-xs font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <span>{t("partnerPerks.templateList")} ({studioOverview!.templates.length})</span>
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${templatesOpen ? "rotate-180" : ""}`} aria-hidden="true" />
              </CollapsibleTrigger>
              <CollapsibleContent>
              <div className="grid gap-2 sm:grid-cols-2">
                {studioOverview!.templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate(tpl)}
                      className="min-w-0 flex-1 truncate rounded px-2 py-1 text-left text-xs font-medium text-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {tpl.templateName}
                    </button>
                    <Tooltip>
                    <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => void handleDeleteTemplate(tpl.id)}
                      aria-label={t("partnerPerks.deleteTemplateLabel", { name: tpl.templateName })}
                      className="h-8 w-8 shrink-0 border-red-200 text-red-600 hover:border-red-600 hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                    </TooltipTrigger>
                    <TooltipContent>{t("partnerPerks.deleteTemplate")}</TooltipContent>
                    </Tooltip>
                  </div>
                ))}
              </div>
              </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-600">{t("partnerPerks.templatesLockedDesc")}</p>
        )}
      </div>

      {/* Basics & Chips */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold text-foreground">{t("hiringStudio.basicsTitle")}</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="studio-title">{t("hiringStudio.titleLabel")}</Label>
            <Input
              id="studio-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("hiringStudio.titlePlaceholder")}
              className="h-10 bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="studio-branch">{t("hiringStudio.branchLabel")}</Label>
            <Select value={location} onValueChange={setLocation} disabled={branchOptions.length === 0}>
              <SelectTrigger id="studio-branch" className="h-10 bg-white">
                <SelectValue placeholder={t("recruiter.form.branchPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {branchOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="studio-deadline">{t("hiringStudio.deadlineLabel")}</Label>
            <Input
              id="studio-deadline"
              type="date"
              min={getTodayInputValue()}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="h-10 bg-white"
            />
          </div>
        </div>

        {/* Job Type Chips */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">{t("hiringStudio.jobTypeLabel")}</Label>
          <div className="flex flex-wrap gap-2">
            {JOB_TYPE_OPTIONS.map((opt) => {
              const active = jobType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setJobType(opt.value)}
                  aria-pressed={active}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#2463EB] bg-[#2463EB] text-white"
                      : "border-slate-200 bg-white text-foreground hover:border-primary hover:bg-primary hover:text-white"
                  }`}
                >
                  {opt.labelKey ? t(opt.labelKey) : opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Work Mode Chips */}
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">{t("hiringStudio.workModeLabel")}</Label>
          <div className="flex flex-wrap gap-2">
            {WORK_MODE_OPTIONS.map((opt) => {
              const active = workMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setWorkMode(opt.value)}
                  aria-pressed={active}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#2463EB] bg-[#2463EB] text-white"
                      : "border-slate-200 bg-white text-foreground hover:border-primary hover:bg-primary hover:text-white"
                  }`}
                >
                  {opt.labelKey ? t(opt.labelKey) : opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Experience + Currency + Salary */}
        <div className="grid gap-3 xl:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="studio-exp" className="text-xs text-muted-foreground">
              {t("hiringStudio.experienceLabel")}
            </Label>
            <Select value={experience} onValueChange={setExperience}>
              <SelectTrigger id="studio-exp" className="h-9 bg-white text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {defaultJobFilterOptions.experience.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.labelKey ? t(opt.labelKey) : opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="studio-currency" className="text-xs text-muted-foreground">
              {t("hiringStudio.currencyLabel")}
            </Label>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger id="studio-currency" className="h-9 bg-white text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.labelKey ? t(opt.labelKey) : opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="studio-salary" className="text-xs text-muted-foreground">
              {t("hiringStudio.salaryLabel")}
            </Label>
            <Select value={salaryRange} onValueChange={setSalaryRange}>
              <SelectTrigger id="studio-salary" className="h-9 bg-white text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SALARY_RANGE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {formatSalaryRangeLabel(opt.value, currency, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Slash Block Description Editor */}
      <StudioBlockEditor value={description} onChange={setDescription} disabled={submitting} />

      {/* 3 Mandatory Blind Screening Strategy Cards */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-bold text-foreground">{t("hiringStudio.strategyTitle")}</h2>
          </div>
          <Badge className="border border-blue-200 bg-blue-50 text-[11px] font-semibold text-primary-dark">
            <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
            {t("hiringStudio.zeroLeakBadge")}
          </Badge>
        </div>
        <p className="rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs text-primary-dark">
          {t("hiringStudio.mandatoryBlindNotice")}
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          {SCREENING_MODES.map((mode) => {
            const active = screeningMode === mode;
            const recommended = mode === "BLIND_CV_WITH_VIVA";
            return (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setScreeningMode(mode);
                  if (mode === "MICRO_TASK") {
                    setMicroTaskForm((prev) => ({ ...prev, blindModeEnabled: true, slaDays }));
                  }
                }}
                aria-pressed={active}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-[#2463EB] bg-[#2463EB]/5 ring-1 ring-[#2463EB]"
                    : "border-slate-200 bg-white hover:border-primary hover:bg-blue-50"
                }`}
              >
                <div className="flex w-full flex-wrap items-start justify-between gap-2">
                  <span className="min-w-0 flex-1 text-xs font-bold text-foreground">
                    {t(`hiringStudio.modes.${mode}.title`)}
                  </span>
                  {recommended && (
                    <Badge variant="outline" className="shrink-0 whitespace-nowrap border-transparent bg-[#2463EB] px-2 py-0.5 text-[10px] text-white">
                      {t("hiringStudio.recommendedBadge")}
                    </Badge>
                  )}
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  {t(`hiringStudio.modes.${mode}.desc`)}
                </p>
              </button>
            );
          })}
        </div>

        {screeningMode === "MICRO_TASK" && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2">
              <span className="text-xs font-medium text-primary-dark">
                {t("partnerPerks.aiMicroTaskHint")}
              </span>
              <Button
                type="button"
                size="sm"
                variant={isPartner ? "default" : "outline"}
                onClick={() => void handleGenerateAiMicroTask()}
                disabled={aiMicroTaskGenerating}
                className={
                  isPartner
                    ? "h-8 w-auto bg-[#2463EB] px-3.5 text-xs text-white hover:bg-[#0F3EA3]"
                    : "h-8 w-auto border-[#2463EB]/30 bg-white px-3.5 text-xs text-primary-dark"
                }
              >
                {aiMicroTaskGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isPartner ? (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {t("partnerPerks.aiMicroTaskCta")}
              </Button>
            </div>
            <MicroTaskFormFields
              value={{ ...microTaskForm, blindModeEnabled: true, slaDays }}
              onChange={(next) => {
                setMicroTaskForm({ ...next, blindModeEnabled: true });
              }}
              disabled={submitting}
            />
          </div>
        )}
      </div>

      {/* SLA Slider + Evaluation Focus Tags */}
      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-4">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <Label className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              {t("hiringStudio.slaSliderTitle")}
            </Label>
            <SlaCommitmentBadge days={slaDays} labelKey="hiringStudio.slaSliderValue" />
          </div>
          <Slider
            min={3}
            max={14}
            step={1}
            value={[slaDays]}
            onValueChange={(vals) => setSlaDays(vals[0] ?? 7)}
            aria-label={t("hiringStudio.slaSliderTitle")}
          />
          <div className="flex justify-between px-2.5" aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => index + 3).map((day) => (
              <span key={day} className="flex w-0 flex-col items-center gap-1 text-[10px] leading-none text-slate-500">
                <span className="h-1.5 w-px bg-slate-400" />
                <span>{day}</span>
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{t("hiringStudio.slaSliderHint")}</p>
        </div>

        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
            <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            {t("hiringStudio.focusTagsTitle")}
          </h3>
          <p className="text-xs text-muted-foreground">{t("hiringStudio.focusTagsHint")}</p>

          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_FOCUS_TAG_PRESETS.map((tag) => {
              const selected = focusTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleFocusTag(tag)}
                  aria-pressed={selected}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    selected
                      ? "border-[#2463EB]/30 bg-[#2463EB]/5 text-primary-dark"
                      : "border-slate-200 bg-slate-50 text-foreground hover:border-primary hover:bg-primary hover:text-white"
                  }`}
                >
                  {selected && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                  {formatFocusTagLabel(tag, t)}
                </button>
              );
            })}
          </div>

          {focusTags.filter((tag) => !(DEFAULT_FOCUS_TAG_PRESETS as readonly string[]).includes(tag)).length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {focusTags
                .filter((tag) => !(DEFAULT_FOCUS_TAG_PRESETS as readonly string[]).includes(tag))
                .map((tag) => (
                  <Badge key={tag} variant="outline" className="gap-1 border-[#2463EB]/30 bg-[#2463EB]/5 px-2.5 py-1 text-xs font-medium text-primary-dark">
                    {tag}
                    <button
                      type="button"
                      onClick={() => toggleFocusTag(tag)}
                      aria-label={tag}
                      className="rounded-full p-0.5 hover:bg-primary hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <Input
              value={customTagInput}
              onChange={(e) => setCustomTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomTag();
                }
              }}
              placeholder={t("hiringStudio.focusTagPlaceholder")}
              className="h-9 min-w-[min(100%,12rem)] flex-1 bg-white text-xs"
            />
            <Button
              type="button"
              size="sm"
              onClick={addCustomTag}
              disabled={!customTagInput.trim() || focusTags.length >= 8}
              className="w-auto shrink-0 gap-1 bg-primary px-3 text-white hover:bg-primary-dark"
            >
              <Plus className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              {t("hiringStudio.addTagButton")}
            </Button>
          </div>
        </div>
      </div>

    </div>
  );

  const previewProps = {
    title,
    companyName,
    location,
    jobType,
    workMode,
    experience,
    salaryRange,
    currency,
    deadline,
    description,
    screeningMode,
    slaDays,
    microTaskDuration: microTaskForm.durationMinutes,
    evaluationFocusTags: focusTags,
  };

  const publishButton = (
    <Button
      type="button"
      onClick={handlePublish}
      disabled={publishDisabled}
      className="w-full gap-2 bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3] sm:w-auto"
    >
      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" aria-hidden="true" />}
      {submitting ? t("hiringStudio.publishing") : isEditMode ? t("hiringStudio.saveChangesCta") : t("hiringStudio.publishCta")}
    </Button>
  );

  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-page py-8">
      <header className="container mx-auto space-y-3 px-4">
          <BackButton onClick={() => navigate(-1)} label={t("common.back")} />
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-foreground sm:text-3xl">
            <Wand2 className="h-7 w-7 shrink-0 text-primary" aria-hidden="true" />
            {isEditMode ? t("hiringStudio.editPageTitle") : t("hiringStudio.pageTitle")}
          </h1>
          <p className="max-w-3xl text-sm text-slate-600">{t("hiringStudio.pageSubtitle")}</p>
      </header>

      {loadingInit ? (
        <div className="flex flex-1 items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : !companyProfile ? (
        <div className="flex flex-1 items-center justify-center px-4 py-16">
          <div className="w-full max-w-xl rounded-2xl border border-border bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7B008]/20 text-foreground">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-primary-dark">
              {t("hiringStudio.companyRequiredTitle")}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t("hiringStudio.companyRequiredDescription")}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                className="w-auto bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3]"
                onClick={() => navigate("/recruiter-verification")}
              >
                {t("recruiter.setupCompanyCta")}
              </Button>
              <BackButton onClick={() => navigate(-1)} label={t("common.back")} />
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Resizable 2-Pane Studio */}
          <div className="container mx-auto mt-6 hidden px-4 lg:block">
          <div className="flex h-[min(70dvh,800px)] min-h-[420px] overflow-hidden rounded-xl border border-border bg-white shadow-sm">
            <ResizablePanelGroup direction="horizontal" className="h-full w-full">
              <ResizablePanel defaultSize={56} minSize={38} className="h-full bg-slate-50/50">
                <div className="h-full overflow-y-auto" role="region" aria-label={t("hiringStudio.mobileWriteTab")} tabIndex={0}>
                  {renderComposePane()}
                </div>
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel defaultSize={44} minSize={32} className="h-full border-l border-border bg-secondary">
                <div className="h-full overflow-y-auto" role="region" aria-label={t("hiringStudio.previewTitle")} tabIndex={0}>
                  <StudioLivePreview {...previewProps} headerAction={publishButton} />
                </div>
              </ResizablePanel>
            </ResizablePanelGroup>
          </div>
          </div>

          {/* Mobile / Tablet Tabs */}
          <div className="mx-4 mt-6 overflow-hidden rounded-xl border border-border bg-white shadow-sm lg:hidden">
            <Tabs defaultValue="compose" className="w-full">
              <div className="border-b bg-white px-4 py-2">
                <TabsList className="grid h-auto w-full grid-cols-2 border border-slate-200 bg-slate-200/75 p-1">
                  <TabsTrigger
                    value="compose"
                    className="group gap-1.5 whitespace-normal rounded-md hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-white"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
                    {t("hiringStudio.mobileWriteTab")}
                  </TabsTrigger>
                  <TabsTrigger
                    value="preview"
                    className="group gap-1.5 whitespace-normal rounded-md hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-white"
                  >
                    <Eye className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
                    {t("hiringStudio.mobilePreviewTab")}
                  </TabsTrigger>
                </TabsList>
                <div className="mt-3 flex justify-end">{publishButton}</div>
              </div>
              <TabsContent value="compose" className="m-0">
                {renderComposePane()}
              </TabsContent>
              <TabsContent value="preview" className="m-0">
                <StudioLivePreview {...previewProps} />
              </TabsContent>
            </Tabs>
          </div>

        </>
      )}
      <div className="container mx-auto px-4 pb-4 pt-2">
        <BlindGlossarySection />
      </div>
    </main>
  );
};

export default HiringStudioPage;
