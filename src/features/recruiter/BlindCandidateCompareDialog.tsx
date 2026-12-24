import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { recruiterApi } from "@/api/recruiter";
import type { RecruiterBlindDossierResponse } from "@/api/blindPassport";
import { formatFocusTagLabel } from "@/features/studio/studioTemplates";
import { getReviewStatusBadgeClassName, getReviewStatusTranslationKey } from "@/lib/dashboardStyles";
import { localizeHeadlineRole } from "@/features/passport/blindDisplayFormatters";

type BlindCandidateCompareDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  jobId: number | null;
  applicationIds: number[];
};

const computeRubricAverage = (scores?: Record<string, number> | null) => {
  if (!scores) return null;
  const vals = Object.values(scores).filter((v) => typeof v === "number");
  if (vals.length === 0) return null;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
};

export function BlindCandidateCompareDialog({
  open,
  onOpenChange,
  token,
  jobId,
  applicationIds,
}: BlindCandidateCompareDialogProps) {
  const { t } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [dossiers, setDossiers] = useState<RecruiterBlindDossierResponse[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !token || !jobId || applicationIds.length < 2) return;
    let cancelled = false;
    setDossiers([]);
    setLoading(true);
    recruiterApi
      .compareApplications(token, jobId, applicationIds)
      .then((res) => {
        if (!cancelled) setDossiers(res);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : translateRef.current("partnerPerks.compareLoadError"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, token, jobId, applicationIds]);

  const handleExportMarkdown = () => {
    if (dossiers.length === 0) return;
    const jobTitle = dossiers[0]?.jobTitle || `#${jobId}`;
    const notAvailable = t("cockpit.exportMd.notAvailable");
    const lines: string[] = [
      `# ${t("partnerPerks.exportMd.title", { jobTitle })}`,
      `${t("partnerPerks.exportMd.generatedAt")}: ${new Date().toISOString()}`,
      "",
    ];

    dossiers.forEach((d, idx) => {
      const label = d.unmasked && d.applicantName
        ? `${d.applicantName} (${d.anonymousCode || `#${d.applicationId}`})`
        : d.anonymousCode || t("partnerPerks.exportMd.candidateFallback", { index: idx + 1 });
      const rubricAvg = computeRubricAverage(d.rubricScores);
      const statusLabel = t(`recruiter.applications.statuses.${getReviewStatusTranslationKey(d.applicationStatus)}`, {
        defaultValue: d.applicationStatus,
      });
      lines.push(`## ${idx + 1}. ${label}`);
      lines.push(`- ${t("partnerPerks.exportMd.status")}: ${statusLabel}`);
      lines.push(
        `- ${t("partnerPerks.exportMd.identity")}: ${
          d.unmasked
            ? t("partnerPerks.exportMd.identityUnmasked")
            : t("partnerPerks.exportMd.identityMasked")
        }`,
      );
      lines.push(`- ${t("partnerPerks.exportMd.skills")}: ${(d.blindCv?.skills ?? []).join(", ") || notAvailable}`);
      lines.push(`- ${t("partnerPerks.exportMd.projectsCount")}: ${d.blindCv?.projects?.length ?? 0}`);
      if (d.authenticityProof) {
        const verdictLabel = d.authenticityProof.verdict
          ? t(`viva.verdicts.${d.authenticityProof.verdict}`, {
              defaultValue: d.authenticityProof.verdict,
            })
          : notAvailable;
        lines.push(
          `- ${t("partnerPerks.exportMd.vivaScore")}: ${d.authenticityProof.authenticityScore ?? 0}/100 (${verdictLabel})`,
        );
        if (d.authenticityProof.scoreBreakdown) {
          const b = d.authenticityProof.scoreBreakdown;
          lines.push(
            `  - ${t("partnerPerks.exportMd.axesLine", {
              ownership: b.architecturalOwnership,
              edge: b.edgeCaseReasoning,
              focus: b.behavioralAuthenticity,
            })}`,
          );
        }
      }
      lines.push(
        `- ${t("partnerPerks.exportMd.rubricAvg")}: ${
          rubricAvg !== null ? `${rubricAvg}/100` : t("partnerPerks.exportMd.notScored")
        }`,
      );
      if (d.rubricNote) {
        lines.push(`- ${t("partnerPerks.exportMd.recruiterNote")}: ${d.rubricNote}`);
      }
      lines.push("");
    });

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `blind-compare-job-${jobId ?? "report"}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(t("partnerPerks.exportSuccess"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-6xl flex-col gap-0 overflow-hidden p-0" onOpenAutoFocus={(event) => { event.preventDefault(); titleRef.current?.focus(); }}>
        <DialogHeader className="shrink-0 border-b border-slate-200 px-4 py-4 pr-12 sm:px-6 sm:pr-12">
          <DialogTitle ref={titleRef} tabIndex={-1} className="flex items-center gap-2 text-lg text-foreground outline-none">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            {t("partnerPerks.compareDialogTitle")}
          </DialogTitle>
          <DialogDescription>
            {dossiers[0]?.jobTitle || t("partnerPerks.compareDialogDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {loading ? (
            <div className="flex items-center justify-center py-14 text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
            </div>
          ) : dossiers.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              {t("partnerPerks.compareLoadError")}
            </p>
          ) : (
            <div className={`grid gap-4 ${dossiers.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
              {dossiers.map((d) => {
                const rubricAvg = computeRubricAverage(d.rubricScores);
                const breakdown = d.authenticityProof?.scoreBreakdown;
                return (
                  <div
                    key={d.applicationId}
                    className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="space-y-1 border-b border-slate-100 pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="min-w-0 break-words font-mono text-sm font-bold text-primary-dark">
                          {d.unmasked && d.applicantName
                            ? d.applicantName
                            : d.anonymousCode || `#${d.applicationId}`}
                        </span>
                        <Badge
                          variant="outline"
                          className={getReviewStatusBadgeClassName(d.applicationStatus)}
                        >
                          {d.unmasked ? (
                            <Unlock className="mr-1 h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                          )}
                          {t(`recruiter.applications.statuses.${getReviewStatusTranslationKey(d.applicationStatus)}`, {
                            defaultValue: d.applicationStatus,
                          })}
                        </Badge>
                      </div>
                      {d.blindCv?.headlineRole && (
                        <p className="text-xs font-medium text-slate-600">
                          {localizeHeadlineRole(d.blindCv.headlineRole, t)}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-1 text-foreground">
                          <Award className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          {t("partnerPerks.compareVivaScore")}
                        </span>
                        <span className="font-mono text-sm text-primary">
                          {d.authenticityProof?.authenticityScore != null ? `${d.authenticityProof.authenticityScore}/100` : "—"}
                        </span>
                      </div>
                      {breakdown && (
                        <div className="space-y-1.5 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                          <div className="flex justify-between">
                            <span>{t("viva.axes.architecturalOwnership")}</span>
                            <span className="font-mono font-semibold">{breakdown.architecturalOwnership}</span>
                          </div>
                          <Progress value={breakdown.architecturalOwnership} className="h-1.5" />
                          <div className="flex justify-between pt-1">
                            <span>{t("viva.axes.edgeCaseReasoning")}</span>
                            <span className="font-mono font-semibold">{breakdown.edgeCaseReasoning}</span>
                          </div>
                          <Progress value={breakdown.edgeCaseReasoning} className="h-1.5" />
                          <div className="flex justify-between pt-1">
                            <span>{t("viva.axes.behavioralAuthenticity")}</span>
                            <span className="font-mono font-semibold">{breakdown.behavioralAuthenticity}</span>
                          </div>
                          <Progress value={breakdown.behavioralAuthenticity} className="h-1.5" />
                        </div>
                      )}
                      {(d.authenticityProof?.authenticityFlags?.length ?? 0) > 0 && (
                        <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {t("partnerPerks.compareFlagsCount", {
                              count: d.authenticityProof!.authenticityFlags.length,
                            })}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-foreground">{t("cockpit.rubricAvgLabel")}</span>
                        <span className="font-mono text-sm text-emerald-700">
                          {rubricAvg !== null ? `${rubricAvg}/100` : "—"}
                        </span>
                      </div>
                      {d.rubricScores && Object.keys(d.rubricScores).length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(d.rubricScores).map(([tag, score]) => (
                            <Badge key={tag} variant="outline" className="border-[#2463EB]/30 bg-[#2463EB]/5 text-[11px] text-primary-dark">
                              {formatFocusTagLabel(tag, t)}: {score}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 border-t border-slate-100 pt-3">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {t("blindPassport.cvSections.skills")} ({d.blindCv?.projects?.length ?? 0}{" "}
                        {t("blindPassport.cvSections.projects").toLowerCase()})
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {(d.blindCv?.skills ?? []).slice(0, 8).map((skill) => (
                          <Badge
                            key={skill}
                            variant="secondary"
                            className="border border-blue-100 bg-blue-50 text-[11px] text-primary-dark"
                          >
                            <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:justify-between sm:px-6">
          <Button variant="outline" className="w-auto px-4" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
          <Button
            onClick={handleExportMarkdown}
            disabled={dossiers.length === 0}
            className="w-auto bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("partnerPerks.exportReportCta")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
