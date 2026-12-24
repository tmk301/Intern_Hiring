import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EmptyStateMessage } from "@/components/ui/empty-state-icon";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  Clock,
  ClipboardCheck,
  Code2,
  Copy,
  Crown,
  FileText,
  FlaskConical,
  FolderGit2,
  Loader2,
  Lock,
  Maximize2,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { isUserMember } from "@/lib/api";
import { useTestMode } from "@/hooks/useTestMode";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { BackButton } from "@/components/ui/back-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { SafeMarkdownPreview } from "@/features/microtask/MicroTaskEditorPanel";
import {
  blindPassportApi,
  type ArtifactType,
  type AuthenticationVerdict,
  type WorkAuthenticityProof,
  type WorkVivaTurn,
} from "@/api/blindPassport";
import { useCognitiveTypingTelemetry } from "./useCognitiveTypingTelemetry";
import {
  localizeArchitectureDigest,
  localizeProofBlindTitle,
} from "./blindDisplayFormatters";

const MAX_PDF_BYTES = 5 * 1024 * 1024;

type VivaArenaPanelProps = {
  token: string;
  proofs: WorkAuthenticityProof[];
  onRefreshOverview: () => Promise<void>;
  returnJobId?: string | null;
  onReturnToJob?: () => void;
};

const verdictBadgeStyle = (verdict: AuthenticationVerdict | null) => {
  switch (verdict) {
    case "VERIFIED_AUTHOR":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "LIKELY_AUTHENTIC":
      return "border-blue-200 bg-blue-50 text-primary-dark";
    case "NEEDS_LIVE_CHECK":
      return "border-amber-300 bg-amber-50 text-amber-700";
    case "SUSPICIOUS_ASSISTANCE":
      return "border-red-200 bg-red-50 text-red-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
};

const scoreTextColor = (score: number) => {
  if (score <= 20) return "text-red-600";
  if (score <= 50) return "text-amber-700";
  if (score <= 80) return "text-blue-600";
  return "text-emerald-600";
};

const scoreBadgeColor = (score: number | null) => {
  if (score == null) return "border-slate-200 bg-slate-50 text-slate-600";
  if (score <= 20) return "border-red-200 bg-red-50 text-red-700";
  if (score <= 50) return "border-amber-300 bg-amber-50 text-amber-700";
  if (score <= 80) return "border-blue-200 bg-blue-50 text-blue-700";
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
};

function VivaTurnDetails({ turns, testMode }: { turns: WorkVivaTurn[]; testMode: boolean }) {
  const { t } = useTranslation();
  return <div className="space-y-2.5">
    {turns.map((turn) => <div key={turn.turnNumber} className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-primary-dark">{t(`viva.dimensions.${turn.focusDimension}`)}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {testMode && <Badge variant="outline" className="font-mono text-[11px]">{turn.questionSource}</Badge>}
          <Badge variant="outline" className={`font-mono text-[11px] ${scoreBadgeColor(turn.turnScore)}`}>{turn.turnScore == null ? "—" : `${turn.turnScore}/100`}</Badge>
        </div>
      </div>
      <p className="whitespace-pre-wrap break-words text-slate-700"><strong className="text-foreground">{t("cockpit.turnQuestionLabel")} </strong>{turn.questionText}</p>
      <p className="whitespace-pre-wrap break-words rounded bg-white p-2 text-slate-700"><strong className="text-foreground">{t("cockpit.turnAnswerLabel")} </strong>{turn.answerText || "—"}</p>
      {turn.aiObservation && <p className="whitespace-pre-wrap break-words text-slate-600"><strong className="text-foreground">{t("cockpit.turnObservationLabel")} </strong>{turn.aiObservation}</p>}
      <p className="font-mono text-[11px] text-slate-500">{t("cockpit.turnTelemetrySummary", { score: turn.turnScore ?? "—", pasteChars: turn.pasteChars, tabSwitches: turn.tabSwitches })}</p>
    </div>)}
  </div>;
}

export function VivaArenaPanel({
  token,
  proofs,
  onRefreshOverview,
  returnJobId,
  onReturnToJob,
}: VivaArenaPanelProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const testMode = useTestMode();
  const isMember = isUserMember(user);
  const canUseMemberFeatures = isMember || testMode;
  const arenaContainerRef = useRef<HTMLDivElement | null>(null);

  const [artifactType, setArtifactType] = useState<ArtifactType>("GITHUB_REPO");
  const [practiceMode, setPracticeMode] = useState(false);
  const [ignoreTelemetryPenalties, setIgnoreTelemetryPenalties] = useState(true);
  const [pauseAutoSubmit, setPauseAutoSubmit] = useState(true);
  const [githubUrl, setGithubUrl] = useState("");
  const [title, setTitle] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("");
  const [content, setContent] = useState("");
  const [caseStudyFile, setCaseStudyFile] = useState<File | null>(null);
  const [starting, setStarting] = useState(false);

  const [activeSession, setActiveSession] = useState<WorkAuthenticityProof | null>(() => {
    const inProgress = proofs.find((p) => p.status === "IN_VIVA") ?? null;
    return inProgress;
  });
  const [gateAccepted, setGateAccepted] = useState(false);
  const [answerText, setAnswerText] = useState("");
  const [submittingTurn, setSubmittingTurn] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(60);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [proofToDelete, setProofToDelete] = useState<WorkAuthenticityProof | null>(null);

  const autoSubmittedTurnRef = useRef<string | null>(null);

  const isInActiveTurn = Boolean(
    activeSession &&
      activeSession.status === "IN_VIVA" &&
      activeSession.currentQuestion &&
      gateAccepted,
  );

  const turnKey = activeSession
    ? `${activeSession.proofId}-${activeSession.currentTurn}`
    : "idle";

  const {
    telemetry,
    handleKeyDown,
    handlePaste,
    trackTextChange,
    buildPayload,
    requestFullscreenSafe,
    exitFullscreenSafe,
  } = useCognitiveTypingTelemetry(isInActiveTurn, turnKey);

  useEffect(() => {
    if (!activeSession || activeSession.status !== "IN_VIVA") return;
    const deadlineIso =
      activeSession.currentQuestion?.deadlineAt || activeSession.turnDeadlineAt;
    if (!deadlineIso) {
      setRemainingSeconds(60);
      return;
    }

    const computeRemaining = () => {
      const diffMs = new Date(deadlineIso).getTime() - Date.now();
      return Math.max(0, Math.ceil(diffMs / 1000));
    };

    setRemainingSeconds(computeRemaining());
    const interval = window.setInterval(() => {
      setRemainingSeconds(computeRemaining());
    }, 500);
    return () => window.clearInterval(interval);
  }, [activeSession]);

  const handleSubmitTurn = useCallback(async () => {
    if (!activeSession || submittingTurn) return;
    setSubmittingTurn(true);
    try {
      const basePayload = buildPayload(answerText);
      const payload = testMode
        ? { ...basePayload, ignoreTelemetryPenalties }
        : basePayload;
      const updated = await blindPassportApi.submitVivaAnswer(
        token,
        activeSession.proofId,
        payload,
      );
      setActiveSession(updated);
      setAnswerText("");
      if (updated.status === "COMPLETED") {
        await exitFullscreenSafe();
        await onRefreshOverview();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("viva.startError"));
    } finally {
      setSubmittingTurn(false);
    }
  }, [
    activeSession,
    submittingTurn,
    buildPayload,
    answerText,
    testMode,
    ignoreTelemetryPenalties,
    token,
    exitFullscreenSafe,
    onRefreshOverview,
    t,
  ]);

  useEffect(() => {
    if (!isInActiveTurn || remainingSeconds > 0 || submittingTurn) return;
    if (testMode && pauseAutoSubmit) return;
    if (autoSubmittedTurnRef.current === turnKey) return;
    autoSubmittedTurnRef.current = turnKey;
    void handleSubmitTurn();
  }, [isInActiveTurn, remainingSeconds, submittingTurn, testMode, pauseAutoSubmit, turnKey, handleSubmitTurn]);

  const handleCaseStudyFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setCaseStudyFile(null);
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
    setCaseStudyFile(file);
  };

  const canStart = useMemo(() => {
    if (artifactType === "GITHUB_REPO") {
      return githubUrl.trim().length > 10;
    }
    if (artifactType === "CODE_SNIPPET") {
      return title.trim().length >= 3 && content.trim().length >= 120;
    }
    return Boolean(caseStudyFile || (title.trim().length >= 3 && content.trim().length >= 120));
  }, [artifactType, githubUrl, title, content, caseStudyFile]);

  const handleStartViva = async () => {
    if (!canStart || starting) return;
    setStarting(true);
    try {
      let session: WorkAuthenticityProof;
      if (artifactType === "CASE_STUDY_DOC" && caseStudyFile) {
        const formData = new FormData();
        formData.append("artifactType", "CASE_STUDY_DOC");
        if (title.trim()) formData.append("title", title.trim());
        formData.append("practiceMode", String(practiceMode && canUseMemberFeatures));
        formData.append("file", caseStudyFile);
        session = await blindPassportApi.startVivaMultipart(token, formData);
      } else {
        session = await blindPassportApi.startVivaJson(token, {
          artifactType,
          githubUrl: artifactType === "GITHUB_REPO" ? githubUrl.trim() : undefined,
          title: title.trim() || undefined,
          codeLanguage: artifactType === "CODE_SNIPPET" ? codeLanguage.trim() : undefined,
          content: artifactType !== "GITHUB_REPO" ? content : undefined,
          practiceMode: practiceMode && canUseMemberFeatures,
        });
      }
      setActiveSession(session);
      setGateAccepted(false);
      setAnswerText("");
      autoSubmittedTurnRef.current = null;
      await onRefreshOverview();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("viva.startError"));
    } finally {
      setStarting(false);
    }
  };

  const handleEnterFullscreenAndBegin = async () => {
    await requestFullscreenSafe(arenaContainerRef.current);
    setGateAccepted(true);
  };

  const handleDeleteProof = async (proofId: number) => {
    setDeletingId(proofId);
    try {
      await blindPassportApi.deleteVivaProof(token, proofId);
      setProofToDelete(null);
      toast.success(t("viva.deleteSuccess"));
      if (activeSession?.proofId === proofId) {
        setActiveSession(null);
      }
      await onRefreshOverview();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("viva.deleteError"));
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopyText = async (text: string, successKey: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t(successKey));
    } catch {
      toast.error(t("purchase.copyError"));
    }
  };

  const handleRerunRepo = (repoUrl: string) => {
    setArtifactType("GITHUB_REPO");
    setGithubUrl(repoUrl);
    setActiveSession(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const completedProofs = proofs.filter((p) => p.status === "COMPLETED");
  const officialProofCount = proofs.filter(
    (p) => !p.practiceMode && (p.status === "COMPLETED" || p.status === "IN_VIVA"),
  ).length;
  const reachedFreeProofLimit = !canUseMemberFeatures && !practiceMode && officialProofCount >= 2;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-primary-dark">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{t("viva.noVoiceNotice")}</span>
      </div>

      {activeSession && activeSession.status === "IN_VIVA" && (
        <div
          ref={arenaContainerRef}
          className="rounded-xl border-2 border-[#2463EB] bg-white p-6 shadow-md"
        >
          {!gateAccepted ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                    <Maximize2 className="h-5 w-5 text-primary" />
                    {t("viva.fullscreenGateTitle")}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">{t("viva.fullscreenGateDesc")}</p>
                </div>
                <Badge className="inline-flex items-center gap-1 border border-blue-200 bg-blue-50 text-primary-dark">
                  <Sparkles className="h-3.5 w-3.5" />
                  {localizeProofBlindTitle(activeSession.blindTitle, i18n.resolvedLanguage)}
                </Badge>
              </div>

              {activeSession.anonymousArchitectureDigest && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t("viva.digestTitle")}
                  </h4>
                  <SafeMarkdownPreview
                    content={localizeArchitectureDigest(
                      activeSession.anonymousArchitectureDigest,
                      i18n.resolvedLanguage,
                    )}
                    emptyMessage=""
                  />
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3">
                {testMode && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setGateAccepted(true)}
                    className="w-auto border-amber-400 bg-[#E7B008]/20 px-5 text-foreground hover:bg-[#E7B008]/35"
                  >
                    <FlaskConical className="h-4 w-4" aria-hidden="true" />
                    {t("testMode.viva.startWithoutFullscreen")}
                  </Button>
                )}
                <Button
                  size="lg"
                  onClick={handleEnterFullscreenAndBegin}
                  className="w-auto bg-[#2463EB] px-6 text-white hover:bg-[#0F3EA3]"
                >
                  <Maximize2 className="h-4 w-4" />
                  {t("viva.enterFullscreenButton")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="inline-flex items-center gap-1 bg-[#2463EB] text-white">
                      <Sparkles className="h-3.5 w-3.5" />
                      {t("viva.turnProgress", {
                        current: activeSession.currentTurn,
                        total: activeSession.totalTurns,
                      })}
                    </Badge>
                    {activeSession.currentQuestion && (
                      <span className="text-sm font-medium text-foreground">
                        {t(`viva.dimensions.${activeSession.currentQuestion.focusDimension}`)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {localizeProofBlindTitle(activeSession.blindTitle, i18n.resolvedLanguage)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!telemetry.isFullscreen && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-auto px-3"
                      onClick={() => void requestFullscreenSafe(arenaContainerRef.current)}
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      {t("viva.reenterFullscreenButton")}
                    </Button>
                  )}
                  <Badge
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-sm ${
                      remainingSeconds <= 15
                        ? "border border-red-300 bg-red-50 text-red-700"
                        : "border border-blue-200 bg-blue-50 text-primary-dark"
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    {t("viva.secondsLeft", { seconds: remainingSeconds })}
                  </Badge>
                </div>
              </div>

              <Progress
                value={(activeSession.currentTurn / activeSession.totalTurns) * 100}
                className="h-2"
              />

              {telemetry.fullscreenExits > 0 && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-[#E7B008]/20 px-3 py-2 text-xs font-medium text-foreground">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{t("viva.fullscreenExitedWarning")}</span>
                </div>
              )}

              {testMode && activeSession.currentQuestion && (
                <div className="space-y-3 rounded-lg border border-amber-300 bg-[#E7B008]/15 p-3.5 text-xs text-foreground">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {t("testMode.viva.toolbarTitle")}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 w-auto border-amber-400 bg-white px-2.5 text-xs text-foreground hover:bg-amber-50"
                        onClick={() =>
                          void handleCopyText(
                            activeSession.currentQuestion!.questionText,
                            "testMode.viva.copiedQuestionOnly",
                          )
                        }
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("testMode.viva.copyQuestionOnly")}
                      </Button>
                      {activeSession.currentQuestion.referenceExcerpt && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 w-auto border-amber-400 bg-white px-2.5 text-xs text-foreground hover:bg-amber-50"
                          onClick={() =>
                            void handleCopyText(
                              [
                                activeSession.currentQuestion!.referencePath
                                  ? `File: ${activeSession.currentQuestion!.referencePath}`
                                  : "",
                                "```",
                                activeSession.currentQuestion!.referenceExcerpt ?? "",
                                "```",
                                "",
                                activeSession.currentQuestion!.questionText,
                              ]
                                .filter(Boolean)
                                .join("\n"),
                              "testMode.viva.copiedWithCode",
                            )
                          }
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          {t("testMode.viva.copyQuestionWithCode")}
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 border-t border-amber-300/60 pt-2.5">
                    <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                      <Switch
                        checked={ignoreTelemetryPenalties}
                        onCheckedChange={setIgnoreTelemetryPenalties}
                      />
                      <span>{t("testMode.viva.contentOnlyGradingLabel")}</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                      <Switch
                        checked={pauseAutoSubmit}
                        onCheckedChange={setPauseAutoSubmit}
                      />
                      <span>{t("testMode.viva.pauseAutoSubmitLabel")}</span>
                    </label>
                  </div>
                </div>
              )}

              {activeSession.currentQuestion?.referenceExcerpt && (
                <div
                  className={`${testMode ? "select-text" : "select-none"} overflow-hidden rounded-lg border border-slate-700 bg-slate-950 shadow-sm`}
                  onCopy={testMode ? undefined : (e) => e.preventDefault()}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 bg-slate-800 px-3.5 py-2 text-xs text-slate-200">
                    <span className="flex items-center gap-2 font-mono font-medium">
                      <Code2 className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
                      <span className="break-all">
                        {activeSession.currentQuestion.referencePath || t("viva.referenceExcerptHeader")}
                      </span>
                    </span>
                    <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[11px] font-medium text-blue-200">
                      {t("viva.openBookBadge")}
                    </span>
                  </div>
                  <pre className="max-h-60 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-slate-100 whitespace-pre-wrap break-words">
                    <code>{activeSession.currentQuestion.referenceExcerpt}</code>
                  </pre>
                </div>
              )}

              {activeSession.currentQuestion && (
                <div
                  className={`${testMode ? "select-text" : "select-none"} rounded-lg border border-blue-200 bg-blue-50/50 p-4`}
                  onCopy={testMode ? undefined : (e) => e.preventDefault()}
                >
                  <p className="text-base font-medium leading-relaxed text-foreground">
                    {activeSession.currentQuestion.questionText}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="viva-answer-input">{t("viva.answerLabel")}</Label>
                <Textarea
                  id="viva-answer-input"
                  rows={5}
                  value={answerText}
                  onChange={(e) => {
                    trackTextChange(e.target.value);
                    setAnswerText(e.target.value);
                  }}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  placeholder={t("viva.answerPlaceholder")}
                  disabled={submittingTurn}
                  className="bg-white text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs text-slate-500">
                  {t("microTask.workspace.charCount", { count: answerText.length })}
                </span>
                <Button
                  onClick={() => void handleSubmitTurn()}
                  disabled={submittingTurn}
                  className="w-auto bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3]"
                >
                  {submittingTurn ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t("viva.submittingTurn")}
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      {activeSession.currentTurn >= activeSession.totalTurns
                        ? t("viva.finishVivaButton")
                        : t("viva.submitTurnButton")}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeSession && activeSession.status === "COMPLETED" && (
        <Card className="border-blue-200 bg-blue-50/40 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg text-foreground">
                  <Award className="h-5 w-5 text-primary" />
                  {localizeProofBlindTitle(activeSession.blindTitle, i18n.resolvedLanguage)}
                </CardTitle>
                <Badge variant="outline" className={`mt-2 gap-1.5 ${scoreBadgeColor(activeSession.authenticityScore)}`}>
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t("viva.scoreLabel", { score: activeSession.authenticityScore ?? "—" })}
                </Badge>
              </div>
              {activeSession.verdict && activeSession.verdict !== "SUSPICIOUS_ASSISTANCE" && activeSession.verdict !== "NEEDS_LIVE_CHECK" && (
                <Badge variant="outline" className={`inline-flex items-center gap-1.5 border ${verdictBadgeStyle(activeSession.verdict)}`}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t(`viva.verdicts.${activeSession.verdict}`)}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeSession.scoreBreakdown && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">{t("viva.axes.architecturalOwnership")}</div>
                  <div className={`mt-1 font-mono text-xl font-bold ${scoreTextColor(activeSession.scoreBreakdown.architecturalOwnership)}`}>
                    {activeSession.scoreBreakdown.architecturalOwnership}/100
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">{t("viva.axes.edgeCaseReasoning")}</div>
                  <div className={`mt-1 font-mono text-xl font-bold ${scoreTextColor(activeSession.scoreBreakdown.edgeCaseReasoning)}`}>
                    {activeSession.scoreBreakdown.edgeCaseReasoning}/100
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <div className="text-xs text-slate-500">{t("viva.axes.behavioralAuthenticity")}</div>
                  <div className={`mt-1 font-mono text-xl font-bold ${scoreTextColor(activeSession.scoreBreakdown.behavioralAuthenticity)}`}>
                    {activeSession.scoreBreakdown.behavioralAuthenticity}/100
                  </div>
                </div>
              </div>
            )}
            {(activeSession.verdict === "SUSPICIOUS_ASSISTANCE" || activeSession.verdict === "NEEDS_LIVE_CHECK" || (activeSession.authenticityFlags && activeSession.authenticityFlags.length > 0)) && (
              <div className="flex flex-wrap gap-2">
                {(activeSession.verdict === "SUSPICIOUS_ASSISTANCE" || activeSession.verdict === "NEEDS_LIVE_CHECK") && <Badge variant="outline" className="inline-flex items-center gap-1.5 border-amber-300 bg-amber-50 text-xs font-medium text-amber-700"><AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{t(`viva.verdicts.${activeSession.verdict}`)}</Badge>}
                {activeSession.authenticityFlags?.map((flag) => (
                  <Badge
                    key={flag}
                    variant="outline"
                    className="inline-flex items-center gap-1.5 border-amber-300 bg-amber-50 text-xs font-medium text-amber-700"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                    {t(`viva.flags.${flag}`, { defaultValue: flag })}
                  </Badge>
                ))}
              </div>
            )}
            {activeSession.turns && activeSession.turns.length > 0 && (
              <div className="space-y-2.5 rounded-lg border border-blue-200 bg-white p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-foreground">
                  <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{t("viva.gradingDetailsTitle")}</span>
                </div>
                <VivaTurnDetails turns={activeSession.turns} testMode={testMode} />
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {testMode && activeSession.artifactType === "GITHUB_REPO" && activeSession.originalUrl && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleRerunRepo(activeSession.originalUrl!)}
                  className="w-auto border-amber-400 bg-white px-4 text-amber-700 hover:border-amber-400 hover:bg-amber-400 hover:text-black"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {t("testMode.viva.rerunRepo")}
                </Button>
              )}
              {returnJobId && onReturnToJob && (
                <BackButton onClick={onReturnToJob} label={t("blindPassport.returnJobButton")} />
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {(!activeSession || activeSession.status !== "IN_VIVA") && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg text-foreground">
                <Sparkles className="h-5 w-5 text-primary" />
                {t("viva.newProofButton")}
              </CardTitle>
              <Badge
                variant="outline"
                className={`px-3 py-1 text-sm ${
                  isMember
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                <Award className={`mr-1.5 h-4 w-4 ${isMember ? "text-emerald-600" : "text-primary"}`} aria-hidden="true" />
                {isMember
                  ? t("memberPerks.unlimitedProofsBadge")
                  : t("memberPerks.freeProofQuotaBadge", { count: officialProofCount, max: 2 })}
              </Badge>
            </div>
            <CardDescription>{t("viva.sectionSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50/50 px-4 py-3">
              <div className="min-w-0 flex-1 basis-64 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary-dark">
                  {isMember ? (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{t("memberPerks.mockVivaTitle")}</span>
                </div>
                <p className="text-xs text-slate-600">{t("memberPerks.mockVivaDesc")}</p>
              </div>
              {canUseMemberFeatures ? (
                <Switch
                  checked={practiceMode}
                  onCheckedChange={setPracticeMode}
                  aria-label={t("memberPerks.mockVivaTitle")}
                />
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="group/upgrade w-auto border-blue-200 bg-white px-3 text-xs text-primary-dark hover:border-primary hover:bg-primary hover:text-white"
                  onClick={() => navigate("/purchase")}
                >
                  <Crown className="h-3.5 w-3.5 text-amber-700 group-hover/upgrade:!text-white" aria-hidden="true" />
                  {t("memberPerks.upgradeMemberShort")}
                </Button>
              )}
            </div>

            {reachedFreeProofLimit && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                <div className="flex min-w-0 flex-1 basis-64 items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <span className="leading-5">{t("memberPerks.proofLimitReachedDesc")}</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="group/upgrade w-auto border-blue-200 bg-white px-3 text-xs text-primary-dark hover:border-primary hover:bg-primary hover:text-white"
                  onClick={() => navigate("/purchase")}
                >
                  <Crown className="h-3.5 w-3.5 text-amber-700 group-hover/upgrade:!text-white" aria-hidden="true" />
                  {t("memberPerks.upgradeMemberShort")}
                </Button>
              </div>
            )}
            <div className="flex gap-3 overflow-x-auto pb-1">
              {(["GITHUB_REPO", "CODE_SNIPPET", "CASE_STUDY_DOC"] as ArtifactType[]).map((type) => {
                const selected = artifactType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setArtifactType(type)}
                    className={`group flex min-w-max flex-1 items-center gap-2.5 whitespace-nowrap rounded-lg border p-3 text-left text-sm font-medium leading-5 transition-colors hover:border-primary hover:bg-primary hover:text-white ${
                      selected
                        ? "border-primary bg-primary text-white"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {type === "GITHUB_REPO" && <FolderGit2 className={`h-4 w-4 shrink-0 group-hover:text-white ${selected ? "text-white" : "text-primary"}`} />}
                    {type === "CODE_SNIPPET" && <Code2 className={`h-4 w-4 shrink-0 group-hover:text-white ${selected ? "text-white" : "text-primary"}`} />}
                    {type === "CASE_STUDY_DOC" && <FileText className={`h-4 w-4 shrink-0 group-hover:text-white ${selected ? "text-white" : "text-primary"}`} />}
                    <span>{t(`viva.artifactTypes.${type}`)}</span>
                  </button>
                );
              })}
            </div>

            {artifactType === "GITHUB_REPO" && (
              <div className="space-y-2">
                <Label htmlFor="viva-github-url">{t("viva.githubUrlLabel")}</Label>
                <Input
                  id="viva-github-url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder={t("viva.githubUrlPlaceholder")}
                  disabled={starting}
                />
              </div>
            )}

            {artifactType !== "GITHUB_REPO" && (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="viva-title">{t("viva.artifactTitleLabel")}</Label>
                  <Input
                    id="viva-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t("viva.artifactTitlePlaceholder")}
                    disabled={starting}
                  />
                </div>
                {artifactType === "CODE_SNIPPET" ? (
                  <div className="space-y-2">
                    <Label htmlFor="viva-lang">{t("viva.codeLanguageLabel")}</Label>
                    <Input
                      id="viva-lang"
                      value={codeLanguage}
                      onChange={(e) => setCodeLanguage(e.target.value)}
                      placeholder={t("viva.codeLanguagePlaceholder")}
                      disabled={starting}
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label htmlFor="viva-pdf-upload">{t("viva.caseStudyPdfLabel")}</Label>
                    <label
                      htmlFor="viva-pdf-upload"
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-700 hover:border-[#2463EB]"
                    >
                      <Upload className="h-4 w-4 text-primary" />
                      <span className="truncate">
                        {caseStudyFile ? caseStudyFile.name : t("viva.caseStudyPdfLabel")}
                      </span>
                      <input
                        id="viva-pdf-upload"
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={handleCaseStudyFileChange}
                        disabled={starting}
                      />
                    </label>
                  </div>
                )}
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="viva-content">{t("viva.contentLabel")}</Label>
                  <Textarea
                    id="viva-content"
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={t("viva.contentPlaceholder")}
                    disabled={starting}
                    className={artifactType === "CODE_SNIPPET" ? "font-mono text-xs" : "text-sm"}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button
                onClick={handleStartViva}
                disabled={!canStart || starting || reachedFreeProofLimit}
                className="w-auto bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3]"
              >
                {starting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("viva.starting")}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {t("viva.startButton")}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-start gap-2 text-base leading-snug text-foreground">
            <Award className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            {t("viva.existingProofsTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {completedProofs.length === 0 ? (
            <EmptyStateMessage>{t("viva.emptyProofs")}</EmptyStateMessage>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {completedProofs.map((proof) => (
                <div
                  key={proof.proofId}
                  className="flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 basis-48 break-words font-semibold leading-6 text-foreground">
                        {localizeProofBlindTitle(proof.blindTitle, i18n.resolvedLanguage)}
                      </div>
                      <Badge
                        className={`inline-flex shrink-0 items-center gap-1 border ${verdictBadgeStyle(proof.verdict)}`}
                      >
                        {proof.verdict === "SUSPICIOUS_ASSISTANCE" ? (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {proof.authenticityScore != null ? `${proof.authenticityScore}/100` : "—"}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <Badge variant="outline" className="max-w-full whitespace-normal border-blue-200 bg-blue-50 text-primary-dark">{t(`viva.artifactTypes.${proof.artifactType}`)}</Badge>
                      {proof.practiceMode && (
                        <Badge className="border border-amber-300 bg-amber-50 text-amber-700">
                          {t("memberPerks.mockVivaBadge")}
                        </Badge>
                      )}
                      {proof.techStack.slice(0, 6).map((tech) => (
                        <span
                          key={tech}
                          className="max-w-full break-all rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                    {proof.verdict && (
                      <Badge
                        variant="outline"
                        className={`max-w-full gap-1.5 whitespace-normal ${
                          proof.verdict === "SUSPICIOUS_ASSISTANCE" || proof.verdict === "NEEDS_LIVE_CHECK"
                            ? "border-amber-300 bg-amber-50 text-amber-700"
                            : verdictBadgeStyle(proof.verdict)
                        }`}
                      >
                        {proof.verdict === "SUSPICIOUS_ASSISTANCE" || proof.verdict === "NEEDS_LIVE_CHECK" ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {t(`viva.verdicts.${proof.verdict}`)}
                      </Badge>
                    )}
                    {proof.turns && proof.turns.length > 0 && (
                      <details className="group rounded-lg border border-blue-200 bg-blue-50/50 p-3 text-xs">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold text-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
                          <span>{t("viva.inspectTurns")}</span>
                          <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <div className="mt-2"><VivaTurnDetails turns={proof.turns} testMode={testMode} /></div>
                      </details>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    {testMode && proof.artifactType === "GITHUB_REPO" && proof.originalUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleRerunRepo(proof.originalUrl!)}
                        className="w-auto border-amber-400 bg-white px-3 text-amber-700 hover:border-amber-400 hover:bg-amber-400 hover:text-black"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("testMode.viva.rerunRepo")}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setProofToDelete(proof)}
                      disabled={deletingId !== null}
                      className="w-auto border-red-200 px-3 text-red-600 hover:border-red-600 hover:bg-red-600 hover:text-white"
                    >
                      {deletingId === proof.proofId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      {t("viva.deleteProof")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <AlertDialog open={proofToDelete !== null} onOpenChange={(open) => { if (!open && deletingId === null) setProofToDelete(null); }}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("viva.deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("viva.deleteConfirmDescription", { title: proofToDelete ? localizeProofBlindTitle(proofToDelete.blindTitle, i18n.resolvedLanguage) : "" })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingId !== null}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700" disabled={deletingId !== null} onClick={(event) => { event.preventDefault(); if (proofToDelete && deletingId === null) void handleDeleteProof(proofToDelete.proofId); }}>
              {deletingId !== null ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
              {t("viva.deleteProof")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
