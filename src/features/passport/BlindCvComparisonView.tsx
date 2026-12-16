import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  CheckCircle2,
  Cpu,
  FileCheck2,
  FileText,
  FolderGit2,
  Globe,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Upload,
  Briefcase,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { blindPassportApi, type BlindCvProfile } from "@/api/blindPassport";
import type { CvItem } from "@/lib/api";
import { localizeHeadlineRole } from "./blindDisplayFormatters";

const MAX_PDF_BYTES = 5 * 1024 * 1024;

type BlindCvComparisonViewProps = {
  token: string;
  cvList: CvItem[];
  activeBlindCv: BlindCvProfile | null;
  isMember?: boolean;
  onRefreshUser?: () => Promise<void>;
  onUpdated: (profile: BlindCvProfile) => void;
};

export function BlindCvComparisonView({
  token,
  cvList,
  activeBlindCv,
  isMember = false,
  onRefreshUser,
  onUpdated,
}: BlindCvComparisonViewProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const maxCvs = isMember ? 10 : 3;
  const isQuotaFull = cvList.length >= maxCvs;
  const [selectedCvId, setSelectedCvId] = useState<string>(
    activeBlindCv?.sourceCvId || cvList[0]?.id || "",
  );
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!selectedCvId && (activeBlindCv?.sourceCvId || cvList[0]?.id)) {
      setSelectedCvId(activeBlindCv?.sourceCvId || cvList[0]?.id || "");
    }
  }, [activeBlindCv?.sourceCvId, cvList, selectedCvId]);

  const categoryLabel = (category: string) => {
    const key = `blindPassport.categories.${category}`;
    const translated = t(key);
    return translated === key ? category : translated;
  };

  const canGenerate = useMemo(
    () => Boolean(uploadedFile || selectedCvId),
    [uploadedFile, selectedCvId],
  );

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setUploadedFile(null);
      return;
    }
    if (isQuotaFull) {
      toast.error(t("profile.resumeMaxCountError", { count: maxCvs }));
      event.target.value = "";
      return;
    }
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      toast.error(t("blindPassport.pdfTypeError"));
      event.target.value = "";
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      toast.error(t("blindPassport.pdfSizeError"));
      event.target.value = "";
      return;
    }
    setUploadedFile(file);
  };

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setGenerating(true);
    const wasFileUpload = Boolean(uploadedFile);
    try {
      const result = wasFileUpload
        ? await blindPassportApi.generateBlindCvFromFile(token, uploadedFile!)
        : await blindPassportApi.generateBlindCvFromCvId(token, selectedCvId);
      onUpdated(result);
      setUploadedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      if (wasFileUpload) {
        if (result.sourceCvId) {
          setSelectedCvId(result.sourceCvId);
        }
        await onRefreshUser?.();
        toast.success(t("blindPassport.generateAndSavedSuccess", { count: result.redactedCount }));
      } else {
        toast.success(t("blindPassport.generateSuccess", { count: result.redactedCount }));
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("blindPassport.generateError"));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg text-[#252D37]">
                <ShieldCheck className="h-5 w-5 text-[#2463EB]" />
                {t("blindPassport.sourceSectionTitle")}
              </CardTitle>
              <CardDescription className="mt-1">
                {t("blindPassport.uploadPdfHint")}
              </CardDescription>
            </div>
            {activeBlindCv && (
              <Badge className="inline-flex items-center gap-1.5 border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t("blindPassport.totalRedactedBadge", { count: activeBlindCv.redactedCount })}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="blind-cv-select">
              {t("blindPassport.selectExistingCv")} ({cvList.length}/{maxCvs})
            </Label>
            <Select
              value={selectedCvId}
              onValueChange={(val) => {
                setSelectedCvId(val);
                setUploadedFile(null);
                if (fileInputRef.current) {
                  fileInputRef.current.value = "";
                }
              }}
              disabled={cvList.length === 0 || generating}
            >
              <SelectTrigger id="blind-cv-select" className="bg-white">
                <SelectValue
                  placeholder={
                    cvList.length === 0
                      ? t("blindPassport.noSavedCvsYet")
                      : t("blindPassport.selectExistingCv")
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {cvList.map((cv) => (
                  <SelectItem key={cv.id} value={cv.id}>
                    {cv.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="blind-cv-upload">{t("blindPassport.uploadNewPdf")}</Label>
            <label
              htmlFor="blind-cv-upload"
              className={`flex items-center justify-between gap-2 rounded-md border border-dashed px-3 py-2 text-sm transition-colors ${
                isQuotaFull || generating
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                  : "cursor-pointer border-slate-300 bg-slate-50 text-slate-700 hover:border-[#2463EB] hover:bg-blue-50/40"
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <Upload className="h-4 w-4 shrink-0 text-[#2463EB]" />
                <span className="truncate">
                  {uploadedFile ? uploadedFile.name : t("blindPassport.uploadNewPdf")}
                </span>
              </span>
              <input
                ref={fileInputRef}
                id="blind-cv-upload"
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={handleFileChange}
                disabled={generating || isQuotaFull}
              />
            </label>
            {isQuotaFull ? (
              <p className="text-xs text-slate-600">
                {t("blindPassport.quotaFullManageHint", { count: maxCvs })}{" "}
                <button
                  type="button"
                  onClick={() => navigate("/profile")}
                  className="font-semibold text-[#2463EB] hover:underline"
                >
                  {t("blindPassport.manageProfileCvsLink")}
                </button>
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                {t("blindPassport.autoSaveToProfileHint")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2 pt-1">
            <div className="text-xs text-slate-500">
              {activeBlindCv?.extractionSource === "LLM_GEMINI"
                ? t("blindPassport.extractionSourceGemini")
                : activeBlindCv
                  ? t("blindPassport.extractionSourceDeterministic")
                  : t("blindPassport.cvSections.emptyState")}
            </div>
            <Button
              onClick={handleGenerate}
              disabled={!canGenerate || generating}
              className="w-auto bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3]"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("blindPassport.generating")}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {t("blindPassport.generateButton")}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {activeBlindCv ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="border-slate-200 bg-white shadow-sm lg:col-span-5">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="flex items-center gap-2 text-base text-[#252D37]">
                <FileCheck2 className="h-4 w-4 text-[#2463EB]" />
                {t("blindPassport.leftColumnTitle")}
              </CardTitle>
              <CardDescription>
                {activeBlindCv.sourceFileName || t("profile.cv_title")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-4">
              {activeBlindCv.redactedItems.map((item) => (
                <div
                  key={item.category}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#252D37]">
                      {categoryLabel(item.category)}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        item.count > 0
                          ? "border-amber-300 bg-[#E7B008]/20 text-[#252D37]"
                          : "border-slate-200 bg-white text-slate-600"
                      }
                    >
                      {item.count > 0
                        ? t("blindPassport.redactedCountLabel", { count: item.count })
                        : t("blindPassport.redactedZero")}
                    </Badge>
                  </div>
                  {item.maskedExamples.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.maskedExamples.map((example, index) => (
                        <code
                          key={`${item.category}-${index}`}
                          className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-xs text-slate-700"
                        >
                          {example}
                        </code>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-blue-200 bg-white shadow-sm lg:col-span-7">
            <CardHeader className="border-b border-blue-100 bg-blue-50/40 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base text-[#0F3EA3]">
                  <FileText className="h-4 w-4" />
                  {t("blindPassport.rightColumnTitle")}
                </CardTitle>
                <Badge className="inline-flex items-center gap-1 border border-blue-200 bg-white text-[#0F3EA3] hover:bg-white">
                  <Cpu className="h-3.5 w-3.5" />
                  {localizeHeadlineRole(activeBlindCv.headlineRole, t)}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 pt-5">
              {activeBlindCv.summaryBlind && (
                <section className="space-y-1.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t("blindPassport.cvSections.summary")}
                  </h4>
                  <p className="text-sm leading-relaxed text-slate-700">
                    {activeBlindCv.summaryBlind}
                  </p>
                </section>
              )}

              {activeBlindCv.skills.length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t("blindPassport.cvSections.skills")}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {activeBlindCv.skills.map((skill) => (
                      <Badge
                        key={skill}
                        variant="secondary"
                        className="border border-blue-100 bg-blue-50 text-[#0F3EA3]"
                      >
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}

              {activeBlindCv.projects.length > 0 && (
                <section className="space-y-3">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <FolderGit2 className="h-3.5 w-3.5 text-[#2463EB]" />
                    {t("blindPassport.cvSections.projects")}
                  </h4>
                  <div className="space-y-3">
                    {activeBlindCv.projects.map((project, idx) => (
                      <div
                        key={`${project.title}-${idx}`}
                        className="rounded-lg border border-slate-200 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-medium text-[#252D37]">{project.title}</div>
                          {project.duration && (
                            <span className="text-xs text-slate-500">{project.duration}</span>
                          )}
                        </div>
                        {project.role && (
                          <p className="mt-0.5 text-xs font-medium text-[#2463EB]">{project.role}</p>
                        )}
                        {project.techStack.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {project.techStack.map((tech) => (
                              <span
                                key={tech}
                                className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>
                        )}
                        {project.highlights.length > 0 && (
                          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                            {project.highlights.map((hl, hIdx) => (
                              <li key={hIdx}>{hl}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {activeBlindCv.experience.length > 0 && (
                <section className="space-y-3">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Briefcase className="h-3.5 w-3.5 text-[#2463EB]" />
                    {t("blindPassport.cvSections.experience")}
                  </h4>
                  <div className="space-y-3">
                    {activeBlindCv.experience.map((exp, idx) => (
                      <div
                        key={`${exp.role}-${idx}`}
                        className="rounded-lg border border-slate-200 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-medium text-[#252D37]">{exp.role}</div>
                          {exp.duration && (
                            <span className="text-xs text-slate-500">{exp.duration}</span>
                          )}
                        </div>
                        {exp.organizationDescriptor && (
                          <p className="text-xs text-slate-600">{exp.organizationDescriptor}</p>
                        )}
                        {exp.highlights.length > 0 && (
                          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                            {exp.highlights.map((hl, hIdx) => (
                              <li key={hIdx}>{hl}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {activeBlindCv.achievements.length > 0 && (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Trophy className="h-3.5 w-3.5 text-[#2463EB]" />
                    {t("blindPassport.cvSections.achievements")}
                  </h4>
                  <ul className="list-disc space-y-1 pl-4 text-sm text-slate-700">
                    {activeBlindCv.achievements.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </section>
              )}

              {activeBlindCv.spokenLanguages.length > 0 && (
                <section className="space-y-2">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <Globe className="h-3.5 w-3.5 text-[#2463EB]" />
                    {t("blindPassport.cvSections.languages")}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {activeBlindCv.spokenLanguages.map((lang) => (
                      <Badge key={lang} variant="outline" className="text-slate-700">
                        {lang}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card className="border-dashed border-slate-300 bg-slate-50/70">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <ShieldCheck className="mb-3 h-10 w-10 text-slate-400" />
            <p className="max-w-lg text-sm text-slate-600">
              {t("blindPassport.cvSections.emptyState")}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
