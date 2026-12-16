import React from "react";
import { useTranslation } from "react-i18next";
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  EyeOff,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BlindModeBadge } from "@/components/jobs/BlindModeBadge";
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

  return (
    <div className="flex min-h-full flex-col bg-[#F3F5F7] p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#252D37]">
          <Sparkles className="h-4 w-4 text-[#2463EB]" aria-hidden="true" />
          {t("hiringStudio.previewTitle")}
        </h2>
        <Badge variant="outline" className="border-[#2463EB]/30 bg-white text-xs text-[#0F3EA3]">
          <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
          {t("sla.badge.commitment", { days: slaDays })}
        </Badge>
      </div>

      <Tabs defaultValue="card" className="flex flex-1 flex-col">
        <TabsList className="grid w-full grid-cols-3 border border-slate-200 bg-slate-200/75 p-1">
          <TabsTrigger
            value="card"
            className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#0F3EA3] data-[state=active]:shadow-sm"
          >
            {t("hiringStudio.previewTabCard")}
          </TabsTrigger>
          <TabsTrigger
            value="detail"
            className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#0F3EA3] data-[state=active]:shadow-sm"
          >
            {t("hiringStudio.previewTabDetail")}
          </TabsTrigger>
          <TabsTrigger
            value="dossier"
            className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#0F3EA3] data-[state=active]:shadow-sm"
          >
            {t("hiringStudio.previewTabDossier")}
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Marketplace Card */}
        <TabsContent value="card" className="mt-4">
          <Card className="relative overflow-hidden rounded-xl border-[#E1E7EF] bg-white shadow-sm">
            <div className="h-1 bg-gradient-to-r from-[#2463EB] to-[#5C8BF0]" />
            <CardHeader className="space-y-3">
              <div>
                <CardTitle className="text-lg font-bold text-[#252D37]">
                  {title.trim() || t("jobs.page.untitled")}
                </CardTitle>
                <p className="mt-1 text-sm font-medium text-[#65758B]">
                  {companyName || "-"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-[#65758B]">
                {location && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F5F7] px-2.5 py-1">
                    <MapPin className="h-3.5 w-3.5 text-[#2463EB]" aria-hidden="true" />
                    <span className="max-w-[240px] truncate">{location}</span>
                  </span>
                )}
                {deadline && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F5F7] px-2.5 py-1">
                    <CalendarDays className="h-3.5 w-3.5 text-[#2463EB]" aria-hidden="true" />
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
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-xs text-emerald-800">
                  <Clock className="mr-1 h-3 w-3" aria-hidden="true" />
                  {t("sla.badge.commitment", { days: slaDays })}
                </Badge>
                {jobType && <Badge variant="secondary">{jobTypeLabel}</Badge>}
                {workMode && <Badge variant="secondary">{workModeLabel}</Badge>}
                {salaryRange && <Badge variant="secondary">{salaryLabel}</Badge>}
              </div>
              <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-[#65758B]">
                {stripMarkdownToPlainText(description) || t("jobs.page.emptyDescription")}
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Full Job Detail */}
        <TabsContent value="detail" className="mt-4 space-y-4">
          <div className="rounded-xl bg-[#0F3EA3] p-5 text-white">
            <h3 className="text-xl font-bold">{title.trim() || t("jobs.page.untitled")}</h3>
            <p className="mt-1 text-sm text-blue-100">{companyName || "-"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {isBlind && (
                <BlindModeBadge
                  screeningMode={screeningMode}
                  durationMinutes={screeningMode === "MICRO_TASK" ? microTaskDuration : null}
                  variant="onDark"
                />
              )}
              {jobType && <Badge className="border-none bg-white/20 text-white">{jobTypeLabel}</Badge>}
              {workMode && <Badge className="border-none bg-white/20 text-white">{workModeLabel}</Badge>}
              {experience && <Badge className="border-none bg-white/20 text-white">{expLabel}</Badge>}
            </div>
          </div>

          {evaluationFocusTags.length > 0 && (
            <Card className="border-[#E1E7EF] bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#252D37]">
                  <Briefcase className="h-4 w-4 text-[#2463EB]" aria-hidden="true" />
                  {t("hiringStudio.focusTagsTitle")}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                {evaluationFocusTags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="outline"
                    className="border-[#2463EB]/30 bg-[#2463EB]/5 text-xs text-[#0F3EA3]"
                  >
                    {formatFocusTagLabel(tag, t)}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}

          <Card className="border-[#E1E7EF] bg-white">
            <CardContent className="pt-5">
              <SafeMarkdownPreview
                content={description}
                emptyMessage={t("jobs.page.emptyDescription")}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Simulated Round-1 Blind Dossier */}
        <TabsContent value="dossier" className="mt-4 space-y-4">
          <Card className="border-[#2463EB]/30 bg-white">
            <CardHeader className="border-b border-slate-100 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-[#0F3EA3]">
                <EyeOff className="h-4 w-4 text-[#2463EB]" aria-hidden="true" />
                {t("hiringStudio.simulatedDossierTitle")}
              </CardTitle>
              <p className="text-xs text-[#65758B]">{t("hiringStudio.simulatedDossierDesc")}</p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2463EB]/25 bg-[#2463EB]/5 p-3">
                <div className="flex items-center gap-2 font-mono font-bold text-[#0F3EA3]">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{isBlind ? "CAND-8F4A2C" : t("hiringStudio.modes.STANDARD_CV.title")}</span>
                </div>
                {screeningMode === "BLIND_CV_WITH_VIVA" && (
                  <Badge className="bg-[#21C45D] text-white">
                    <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {t("viva.scoreLabel", { score: 91 })}
                  </Badge>
                )}
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#252D37]">
                    {t("hiringStudio.modes." + screeningMode + ".title")}
                  </span>
                  <Badge variant="outline" className="border-[#E7B008] bg-[#E7B008]/20 text-[#252D37]">
                    <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                    {t("sla.badge.commitment", { days: slaDays })}
                  </Badge>
                </div>
                <p className="text-[#65758B]">{t("hiringStudio.modes." + screeningMode + ".desc")}</p>
              </div>

              {evaluationFocusTags.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#252D37]">{t("cockpit.rubricTitle")}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {evaluationFocusTags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-[11px]">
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
