import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Crown,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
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
import { useAuth } from "@/context/AuthContext";
import { isUserMember } from "@/lib/api";
import { useTestMode } from "@/hooks/useTestMode";
import { candidateApi, type PublicJobPost } from "@/api/jobs";
import { isApiError } from "@/api/client";
import {
  blindPassportApi,
  resolveEffectiveScreeningMode,
  type BlindCvFitCheckResponse,
  type BlindPassportOverviewResponse,
} from "@/api/blindPassport";
import {
  localizeHeadlineRole,
  localizeProofBlindTitle,
} from "@/features/passport/blindDisplayFormatters";

type BlindOneClickApplyDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job: PublicJobPost | null;
  onApplied?: (jobId: string) => void;
};

export function BlindOneClickApplyDialog({
  open,
  onOpenChange,
  job,
  onApplied,
}: BlindOneClickApplyDialogProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const testMode = useTestMode();
  const isMember = isUserMember(user) || testMode;

  const [overview, setOverview] = useState<BlindPassportOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedProofId, setSelectedProofId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [fitResult, setFitResult] = useState<BlindCvFitCheckResponse | null>(null);
  const [checkingFit, setCheckingFit] = useState(false);

  const effectiveMode = useMemo(
    () => resolveEffectiveScreeningMode(job?.blindScreeningMode, job?.blindModeEnabled),
    [job],
  );
  const vivaRequired = effectiveMode === "BLIND_CV_WITH_VIVA";

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    setLoading(true);
    setFitResult(null);
    blindPassportApi
      .getOverview(token)
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        const firstCompleted =
          data.workProofs.find((p) => p.status === "COMPLETED" && !p.practiceMode) ?? null;
        setSelectedProofId(firstCompleted ? firstCompleted.proofId : null);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : t("blindPassport.generateError"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, token, t]);

  const completedProofs = useMemo(
    () => (overview?.workProofs ?? []).filter((p) => p.status === "COMPLETED" && !p.practiceMode),
    [overview],
  );

  const handleRunFitCheck = async () => {
    if (!token || !job || checkingFit) return;
    setCheckingFit(true);
    try {
      const res = await blindPassportApi.checkJobFit(token, Number(job.id), i18n.resolvedLanguage);
      setFitResult(res);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("memberPerks.fitCheckError"));
    } finally {
      setCheckingFit(false);
    }
  };

  const hasBlindCv = Boolean(overview?.activeBlindCv);
  const canSubmit = Boolean(
    job && token && hasBlindCv && (!vivaRequired || selectedProofId !== null),
  );

  const handleOneClickSubmit = async () => {
    if (!job || !token || !canSubmit) return;
    setSubmitting(true);
    try {
      await candidateApi.applyJob(
        token,
        job.id,
        overview?.activeBlindCv?.sourceCvId || null,
        selectedProofId,
      );
      toast.success(t("blindPassport.oneClick.successToast"));
      onApplied?.(String(job.id));
      onOpenChange(false);
    } catch (error) {
      toast.error(isApiError(error) && error.rawMessage ? error.rawMessage : error instanceof Error ? error.message : t("blindPassport.generateError"));
    } finally {
      setSubmitting(false);
    }
  };

  const goToPassport = (tab: "cv" | "viva") => {
    onOpenChange(false);
    const jobQuery = job ? `&returnJobId=${encodeURIComponent(job.id)}` : "";
    navigate(`/blind-passport?tab=${tab}${jobQuery}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] overflow-x-hidden max-w-xl">
        <DialogHeader className="min-w-0 pr-7">
          <DialogTitle className="flex items-start gap-2 text-left text-lg leading-snug text-foreground">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
            {t("blindPassport.oneClick.dialogTitle")}
          </DialogTitle>
          <DialogDescription className="break-words [overflow-wrap:anywhere]">
            {job ? `${job.title} — ${job.company}` : t("blindPassport.oneClick.dialogDesc")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
          </div>
        ) : (
          <div className="min-w-0 space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium text-foreground">
                  {t("blindPassport.oneClick.stepBlindCv")}
                </div>
                {hasBlindCv ? (
                  <Badge className="inline-flex items-center gap-1 border border-emerald-200 bg-emerald-50 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {t("blindPassport.oneClick.readyLabel")}
                  </Badge>
                ) : (
                  <Badge className="inline-flex items-center gap-1 border border-amber-200 bg-amber-50 text-amber-800">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {t("blindPassport.oneClick.missingLabel")}
                  </Badge>
                )}
              </div>
              {hasBlindCv && overview?.activeBlindCv ? (
                <p className="mt-1.5 text-xs text-slate-600">
                  {overview.activeBlindCv.headlineRole
                    ? localizeHeadlineRole(overview.activeBlindCv.headlineRole, t)
                    : overview.activeBlindCv.sourceFileName || t("profile.cv_title")}{" "}
                  •{" "}
                  {t("blindPassport.totalRedactedBadge", {
                    count: overview.activeBlindCv.redactedCount,
                  })}
                </p>
              ) : (
                <div className="mt-3">
                  <Button
                    size="sm"
                    onClick={() => goToPassport("cv")}
                    className="w-auto bg-[#2463EB] px-4 text-white hover:bg-[#0F3EA3]"
                  >
                    {t("blindPassport.oneClick.setupCvCta")}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium text-foreground">
                  {t("blindPassport.oneClick.stepViva")}
                </div>
                <Badge
                  variant="outline"
                  className={
                    vivaRequired
                      ? "border-blue-200 bg-blue-50 text-primary-dark"
                      : "border-slate-200 bg-white text-slate-600"
                  }
                >
                  {vivaRequired
                    ? t("blindPassport.oneClick.requiredBadge")
                    : t("blindPassport.oneClick.optionalBadge")}
                </Badge>
              </div>

              {completedProofs.length > 0 ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-slate-600">
                    {t("blindPassport.oneClick.selectProofPrompt")}
                  </p>
                  <div className="space-y-2">
                    {completedProofs.map((proof) => {
                      const selected = selectedProofId === proof.proofId;
                      return (
                        <button
                          key={proof.proofId}
                          type="button"
                          onClick={() =>
                            setSelectedProofId(selected && !vivaRequired ? null : proof.proofId)
                          }
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                            selected
                              ? "border-[#2463EB] bg-blue-50 text-primary-dark"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="flex min-w-0 flex-1 items-start gap-2">
                            <Award className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span className="min-w-0 break-words font-medium [overflow-wrap:anywhere]">
                              {localizeProofBlindTitle(proof.blindTitle, i18n.resolvedLanguage)}
                            </span>
                          </span>
                          <Badge className="shrink-0 border border-emerald-200 bg-emerald-50 font-mono text-emerald-700">
                            {proof.authenticityScore ?? 0}/100
                          </Badge>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="mt-3">
                  <Button
                    size="sm"
                    variant={vivaRequired ? "default" : "outline"}
                    onClick={() => goToPassport("viva")}
                    className={
                      vivaRequired ? "w-auto bg-[#2463EB] px-4 text-white hover:bg-[#0F3EA3]" : "w-auto px-4"
                    }
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t("blindPassport.oneClick.setupVivaCta")}
                  </Button>
                </div>
              )}
            </div>

            {hasBlindCv && (
              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-primary-dark">
                    {isMember ? (
                      <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                    )}
                    <span>{t("memberPerks.fitCheckTitle")}</span>
                  </div>
                </div>

                {isMember ? (
                  <div className="mt-2.5 space-y-3">
                    {!fitResult ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-600">{t("memberPerks.fitCheckDesc")}</p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleRunFitCheck()}
                          disabled={checkingFit}
                          className="h-auto w-auto max-w-full whitespace-normal border-[#2463EB]/30 bg-white px-3.5 py-2 text-primary-dark hover:border-primary hover:bg-primary hover:text-white"
                        >
                          {checkingFit ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              {t("memberPerks.fitChecking")}
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-3.5 w-3.5" />
                              {t("memberPerks.runFitCheckCta")}
                            </>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-foreground">{t("memberPerks.fitScoreLabel")}</span>
                          <span className="font-mono text-sm text-primary">
                            {fitResult.matchScore}%
                          </span>
                        </div>
                        <Progress value={fitResult.matchScore} className="h-2" />
                        {fitResult.matchedAreas.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {fitResult.matchedAreas.map((item) => (
                              <Badge
                                key={item}
                                variant="outline"
                                className="border-emerald-200 bg-emerald-50 text-[11px] text-emerald-700"
                              >
                                {item}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {fitResult.missingAreas.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {fitResult.missingAreas.map((item) => (
                              <Badge
                                key={item}
                                variant="outline"
                                className="border-amber-200 bg-amber-50 text-[11px] text-amber-800"
                              >
                                + {item}
                              </Badge>
                            ))}
                          </div>
                        )}
                        {fitResult.suggestions.length > 0 && (
                          <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                            {fitResult.suggestions.map((tip, idx) => (
                              <li key={idx}>{tip}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600">{t("memberPerks.fitCheckLockedDesc")}</p>
                    <Button
                      type="button"
                      size="sm"
                      className="w-auto bg-[#2463EB] px-3.5 text-white hover:bg-[#0F3EA3]"
                      onClick={() => {
                        onOpenChange(false);
                        navigate("/purchase");
                      }}
                    >
                      <Crown className="h-3.5 w-3.5 text-[#F8CB44]" aria-hidden="true" />
                      {t("memberPerks.upgradeMemberPriceCta")}
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-start gap-2 rounded-md border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs text-primary-dark">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t("blindPassport.oneClick.zeroLeakFooter")}</span>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" className="w-full px-4 hover:border-destructive hover:bg-destructive hover:text-white sm:w-auto" onClick={() => onOpenChange(false)} disabled={submitting}>
            {t("common.cancel", { defaultValue: "Cancel" })}
          </Button>
          <Button
            onClick={() => void handleOneClickSubmit()}
            disabled={!canSubmit || submitting || loading}
            className="h-auto w-full whitespace-normal bg-[#2463EB] px-5 py-2 text-white hover:bg-[#0F3EA3] sm:w-auto"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("blindPassport.oneClick.submitting")}
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                {t("blindPassport.oneClick.submitButton")}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
