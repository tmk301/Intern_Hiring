import React from "react";
import { useTranslation } from "react-i18next";
import {
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  EyeOff,
  FileText,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BlindModeBadge } from "@/components/jobs/BlindModeBadge";
import { SlaCommitmentBadge } from "@/components/jobs/SlaCommitmentBadge";
import { SafeMarkdownPreview } from "@/features/microtask/MicroTaskEditorPanel";
import { formatFocusTagLabel } from "@/features/studio/studioTemplates";
import { stripMarkdownToPlainText } from "@/lib/formatters";
import {
  JOB_TYPE_OPTIONS,
  WORK_MODE_OPTIONS,
  defaultJobFilterOptions,
  formatSalaryRangeLabel,
} from "@/components/jobs/jobFilterConfig";
import type { BlindScreeningMode } from "@/lib/api";

type StudioLivePreviewProps = {
  title: string;
  companyName: string;
  location: string;
  jobType: string;
  workMode: string;
  experience: string;
  salaryRange: string;
  currency: string;
  deadline: string;
  description: string;
  screeningMode: BlindScreeningMode;
  slaDays: number;
  microTaskDuration?: number;
  evaluationFocusTags: string[];
  headerAction?: React.ReactNode;
};

export const StudioLivePreview: React.FC<StudioLivePreviewProps> = ({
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
  microTaskDuration,
  evaluationFocusTags,
  headerAction,
}) => {
  const { t } = useTranslation();

  const isBlind = screeningMode !== "STANDARD_CV";
  const jobTypeOption = JOB_TYPE_OPTIONS.find((item) => item.value === jobType);
  const workModeOption = WORK_MODE_OPTIONS.find((item) => item.value === workMode);
  const expOption = defaultJobFilterOptions.experience.find((item) => item.value === experience);

  const jobTypeLabel = jobTypeOption?.labelKey ? t(jobTypeOption.labelKey) : jobType || "-";
  const workModeLabel = workModeOption?.labelKey ? t(workModeOption.labelKey) : workMode || "-";
  const expLabel = expOption?.labelKey ? t(expOption.labelKey) : experience || "-";
  const salaryLabel = salaryRange ? formatSalaryRangeLabel(salaryRange, currency || "VND", t) : "-";
  const basicTags = [
    { key: "type", value: jobType, label: jobTypeLabel },
    { key: "mode", value: workMode, label: workModeLabel },
    { key: "experience", value: experience, label: expLabel },
    { key: "salary", value: salaryRange, label: salaryLabel },
  ];
  const basicTagClassName = "border-emerald-200 bg-emerald-50 text-emerald-700";

  return (
    <div className="flex min-h-full flex-col bg-secondary p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          {t("hiringStudio.previewTitle")}
        </h2>
        {headerAction}
      </div>

      <Tabs defaultValue="card" className="flex flex-1 flex-col">
        <TabsList className="grid h-auto w-full grid-cols-3 items-stretch gap-1 border border-slate-200 bg-slate-200/75 p-1">
          <TabsTrigger
            value="card"
            className="group min-w-0 gap-1.5 whitespace-normal rounded-md px-1.5 text-center text-xs leading-tight hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-white"
          >
            <Briefcase className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{t("hiringStudio.previewTabCard")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="detail"
            className="group min-w-0 gap-1.5 whitespace-normal rounded-md px-1.5 text-center text-xs leading-tight hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-white"
          >
            <FileText className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{t("hiringStudio.previewTabDetail")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="dossier"
            className="group min-w-0 gap-1.5 whitespace-normal rounded-md px-1.5 text-center text-xs leading-tight hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-white"
          >
            <EyeOff className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{t("hiringStudio.previewTabDossier")}</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Marketplace Card */}
        <TabsContent value="card" className="mt-4">
          <Card className="relative overflow-hidden rounded-xl border-border bg-white shadow-sm">
            <div className="h-1 bg-gradient-to-r from-[#2463EB] to-[#5C8BF0]" />
            <CardHeader className="space-y-3">
              <div>
                <CardTitle className="text-lg font-bold text-foreground">
                  {title.trim() || t("jobs.page.untitled")}
                </CardTitle>
                <p className="mt-1 text-sm font-medium text-muted-foreground">
                  {companyName || "-"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {location && (
                  <span className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="max-w-[240px] truncate">{location}</span>
                  </span>
                )}
                {deadline && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700">
                    <CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {deadline}
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {isBlind && (
                  <BlindModeBadge
                    screeningMode={screeningMode}
                    durationMinutes={screeningMode === "MICRO_TASK" ? microTaskDuration : null}
                  />
                )}
                <SlaCommitmentBadge days={slaDays} />
                {basicTags.filter((tag) => tag.value).map((tag) => (
                  <Badge key={tag.key} variant="outline" className={basicTagClassName}>{tag.label}</Badge>
                ))}
              </div>
              {description.trim() && (
                <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
                  {stripMarkdownToPlainText(description)}
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Full Job Detail */}
        <TabsContent value="detail" className="mt-4 space-y-4">
          <div className="hero-gradient rounded-xl p-5 text-white">
            <h3 className="text-xl font-bold">{title.trim() || t("jobs.page.untitled")}</h3>
            <p className="mt-1 text-sm text-blue-100">{companyName || "-"}</p>
            {(location || deadline) && (
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {location && <span className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700"><MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" /><span className="max-w-[240px] truncate">{location}</span></span>}
                {deadline && <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700"><CalendarDays className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{deadline}</span>}
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {isBlind && (
                <BlindModeBadge
                  screeningMode={screeningMode}
                  durationMinutes={screeningMode === "MICRO_TASK" ? microTaskDuration : null}
                  variant="onDark"
                />
              )}
              <SlaCommitmentBadge days={slaDays} />
              {basicTags.filter((tag) => tag.value).map((tag) => (
                <Badge key={tag.key} variant="outline" className={basicTagClassName}>{tag.label}</Badge>
              ))}
            </div>
          </div>

            <Card className="border-border bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  {t("hiringStudio.focusTagsTitle")}
                </CardTitle>
              </CardHeader>
              {evaluationFocusTags.length > 0 && <CardContent className="flex flex-wrap gap-1.5">
                {evaluationFocusTags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className="border-[#2463EB]/30 bg-[#2463EB]/5 text-xs text-primary-dark"
                  >
                    {formatFocusTagLabel(tag, t)}
                  </Badge>
                ))}
              </CardContent>}
            </Card>

          <Card className="border-border bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
                {t("common.description")}
              </CardTitle>
            </CardHeader>
            {description.trim() && <CardContent>
              <SafeMarkdownPreview
                content={description}
                emptyMessage=""
              />
            </CardContent>}
          </Card>
        </TabsContent>

        {/* Tab 3: Simulated Round-1 Blind Dossier */}
        <TabsContent value="dossier" className="mt-4 space-y-4">
          <Card className="border-[#2463EB]/30 bg-white">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-primary-dark">
                <EyeOff className="h-4 w-4 text-primary" aria-hidden="true" />
                {t("hiringStudio.simulatedDossierTitle")}
              </CardTitle>
              <p className="text-xs text-muted-foreground">{t("hiringStudio.simulatedDossierDesc")}</p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2463EB]/25 bg-[#2463EB]/5 p-3">
                <div className="flex items-center gap-2 font-mono font-bold text-primary-dark">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{isBlind ? "CAND-8F4A2C" : t("hiringStudio.modes.STANDARD_CV.title")}</span>
                </div>
                {screeningMode === "BLIND_CV_WITH_VIVA" && (
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {t("viva.scoreLabel", { score: 91 })}
                  </Badge>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground">
                    {t("hiringStudio.modes." + screeningMode + ".title")}
                  </span>
                  <SlaCommitmentBadge days={slaDays} />
                </div>
                <p className="text-muted-foreground">{t("hiringStudio.modes." + screeningMode + ".desc")}</p>
              </div>

              {evaluationFocusTags.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-foreground">{t("cockpit.rubricTitle")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {evaluationFocusTags.map((tag) => (
                      <Badge key={tag} variant="outline" className="border-[#2463EB]/30 bg-[#2463EB]/5 text-xs text-primary-dark">
                        {formatFocusTagLabel(tag, t)}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default StudioLivePreview;
