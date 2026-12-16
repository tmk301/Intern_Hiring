import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CloudOff,
  Copy,
  FileCode2,
  FlaskConical,
  Loader2,
  Play,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useTestMode } from "@/hooks/useTestMode";
import {
  candidateApi,
  isApiError,
  jobApi,
  microTaskApi,
  type CandidateApplication,
  type MicroTaskDefenseResponse,
  type MicroTaskSessionResponse,
  type MicroTaskSubmitResponse,
  type PublicJobPost,
} from "@/lib/api";
import { isCandidateRole } from "@/lib/roles";
import { formatCountdownSeconds, formatDateTime, getErrorMessage } from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { MicroTaskEditorPanel, SafeMarkdownPreview } from "@/features/microtask/MicroTaskEditorPanel";
import { MicroTaskDefenseStep } from "@/features/microtask/MicroTaskDefenseStep";
import { useMicroTaskTelemetry } from "@/features/microtask/useMicroTaskTelemetry";
import { cn } from "@/lib/utils";

type WorkspaceStage = "INTRO" | "IN_PROGRESS" | "AWAITING_DEFENSE" | "COMPLETED";
type AutosaveState = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_INTERVAL_MS = 15_000;

const MicroTaskWorkspacePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { jobId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, token, isAuthenticated, isLoading: authLoading } = useAuth();
  const testMode = useTestMode();

  const [stage, setStage] = useState<WorkspaceStage>("INTRO");
  const [ignoreTelemetryPenalties, setIgnoreTelemetryPenalties] = useState(true);
  const [pauseAutoSubmit, setPauseAutoSubmit] = useState(true);
  const [isResettingApp, setIsResettingApp] = useState(false);
  const [session, setSession] = useState<MicroTaskSessionResponse | null>(null);
  const [content, setContent] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [autosaveState, setAutosaveState] = useState<AutosaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isSubmittingTask, setIsSubmittingTask] = useState(false);
  const [isAutoSubmittingTask, setIsAutoSubmittingTask] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [defenseInfo, setDefenseInfo] = useState<{
    anonymousCode: string;
    question: string;
    remainingSeconds: number;
  } | null>(null);
  const [isSubmittingDefense, setIsSubmittingDefense] = useState(false);
  const [completedResult, setCompletedResult] = useState<MicroTaskDefenseResponse | null>(null);

  const contentRef = useRef(content);
  const seqNoRef = useRef(0);
  const targetEndMsRef = useRef(0);
  const autosaveInFlightRef = useRef(false);
  const submitInFlightRef = useRef(false);

  const telemetry = useMicroTaskTelemetry(stage === "IN_PROGRESS");

  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  const {
    data: job = null,
    isLoading: jobLoading,
    error: jobError,
  } = useQuery<PublicJobPost>({
    queryKey: ["jobs", "detail", jobId, "public"],
    queryFn: () => jobApi.getJobDetail(jobId!),
    enabled: Boolean(jobId),
  });

  const { data: myApplications = [], isLoading: appsLoading } = useQuery<CandidateApplication[]>({
    queryKey: ["candidate-applications", token],
    queryFn: () => candidateApi.listApplications(token!),
    enabled: Boolean(token && isCandidateRole(user?.role)),
  });

  const existingApplication = useMemo(
    () => myApplications.find((app) => String(app.jobId) === String(jobId)) ?? null,
    [myApplications, jobId],
  );

  // Warn user before accidentally closing tab during active task/defense
  useEffect(() => {
    if (stage !== "IN_PROGRESS" && stage !== "AWAITING_DEFENSE") return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = t("microTask.workspace.leaveWarning");
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [stage, t]);

  const handleStartOrResume = useCallback(async () => {
    if (!token || !jobId || isStarting) return;
    setIsStarting(true);
    try {
      const started = await microTaskApi.startSession(token, jobId);
      setSession(started);
      seqNoRef.current = started.lastSeqNo ?? 0;
      telemetry.resetAll();

      if (started.status === "AWAITING_DEFENSE" && started.defenseQuestion) {
        setDefenseInfo({
          anonymousCode: started.anonymousCode,
          question: started.defenseQuestion,
          remainingSeconds: started.defenseRemainingSeconds ?? 60,
        });
        setStage("AWAITING_DEFENSE");
        return;
      }

      const initialContent = started.draftContent ?? started.starterCode ?? "";
      setContent(initialContent);
      contentRef.current = initialContent;
      const secs = Math.max(0, started.remainingSeconds ?? started.durationMinutes * 60);
      targetEndMsRef.current = Date.now() + secs * 1000;
      setRemainingSeconds(secs);
      setAutosaveState("idle");
      setStage("IN_PROGRESS");
    } catch (error) {
      toast.error(getErrorMessage(error, t("microTask.intro.startError")));
    } finally {
      setIsStarting(false);
    }
  }, [isStarting, jobId, t, telemetry, token]);

  const handleSubmitTask = useCallback(
    async (isAuto = false) => {
      if (!token || !jobId || submitInFlightRef.current) return;
      submitInFlightRef.current = true;
      setConfirmSubmitOpen(false);
      setIsSubmittingTask(true);
      if (isAuto) setIsAutoSubmittingTask(true);

      const deltas = telemetry.consumeDeltas();
      try {
        const result: MicroTaskSubmitResponse = await microTaskApi.submitTask(token, jobId, {
          finalContent: contentRef.current,
          pasteEventsDelta: deltas.pasteEventsDelta,
          maxPasteCharsDelta: deltas.maxPasteCharsDelta,
          tabSwitchesDelta: deltas.tabSwitchesDelta,
          ...(testMode ? { ignoreTelemetryPenalties } : {}),
        });
        setDefenseInfo({
          anonymousCode: result.anonymousCode,
          question: result.defenseQuestion,
          remainingSeconds: Math.max(1, result.defenseRemainingSeconds ?? 60),
        });
        setStage("AWAITING_DEFENSE");
        void queryClient.invalidateQueries({ queryKey: ["candidate-applications", token] });
      } catch (error) {
        telemetry.restoreDeltas(deltas);
        if (isApiError(error) && error.status === 429) {
          toast.error(
            t("microTask.workspace.rateLimitToast", {
              seconds: error.retryAfterSeconds ?? 10,
            }),
          );
        } else {
          toast.error(getErrorMessage(error, t("microTask.workspace.submitError")));
        }
      } finally {
        submitInFlightRef.current = false;
        setIsSubmittingTask(false);
        setIsAutoSubmittingTask(false);
      }
    },
    [ignoreTelemetryPenalties, jobId, queryClient, t, telemetry, testMode, token],
  );

  // Server-synced countdown timer for IN_PROGRESS
  useEffect(() => {
    if (stage !== "IN_PROGRESS") return;
    const intervalId = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((targetEndMsRef.current - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next <= 0 && !(testMode && pauseAutoSubmit)) {
        window.clearInterval(intervalId);
        void handleSubmitTask(true);
      }
    }, 500);

    return () => window.clearInterval(intervalId);
  }, [stage, handleSubmitTask, testMode, pauseAutoSubmit]);

  // 15-second silent autosave + telemetry snapshots (globalLoading: false)
  useEffect(() => {
    if (stage !== "IN_PROGRESS" || !token || !jobId) return;

    const intervalId = window.setInterval(async () => {
      if (autosaveInFlightRef.current || submitInFlightRef.current) return;
      autosaveInFlightRef.current = true;
      setAutosaveState("saving");

      const nextSeq = seqNoRef.current + 1;
      const deltas = telemetry.consumeDeltas();

      try {
        const res = await microTaskApi.saveSnapshot(token, jobId, {
          seqNo: nextSeq,
          content: contentRef.current,
          pasteEventsDelta: deltas.pasteEventsDelta,
          maxPasteCharsDelta: deltas.maxPasteCharsDelta,
          tabSwitchesDelta: deltas.tabSwitchesDelta,
        });
        seqNoRef.current = nextSeq;
        if (typeof res.remainingSeconds === "number") {
          targetEndMsRef.current = Date.now() + Math.max(0, res.remainingSeconds) * 1000;
          setRemainingSeconds(Math.max(0, res.remainingSeconds));
        }
        setLastSavedAt(
          new Date(res.savedAt || Date.now()).toLocaleTimeString(
            i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN",
            { hour: "2-digit", minute: "2-digit", second: "2-digit" },
          ),
        );
        setAutosaveState("saved");
      } catch {
        telemetry.restoreDeltas(deltas);
        setAutosaveState("error");
      } finally {
        autosaveInFlightRef.current = false;
      }
    }, AUTOSAVE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [i18n.resolvedLanguage, jobId, stage, telemetry, token]);

  const handleSubmitDefense = async (defenseAnswer: string) => {
    if (!token || !jobId) return;
    setIsSubmittingDefense(true);
    try {
      const response = await microTaskApi.submitDefense(token, jobId, { defenseAnswer });
      setCompletedResult(response);
      setStage("COMPLETED");
      void queryClient.invalidateQueries({ queryKey: ["candidate-applications", token] });
    } catch (error) {
      toast.error(getErrorMessage(error, t("microTask.defense.submitError")));
      throw error;
    } finally {
      setIsSubmittingDefense(false);
    }
  };

  const handleCopyPrompt = async () => {
    if (!session) return;
    const text = [
      `# ${session.title}`,
      "",
      session.prompt,
      session.starterCode ? `\nStarter code:\n\`\`\`\n${session.starterCode}\n\`\`\`` : "",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("testMode.microTask.copiedPrompt"));
    } catch {
      toast.error(t("purchase.copyError"));
    }
  };

  const handleResetApplicationForTest = async () => {
    if (!token || !jobId || isResettingApp) return;
    setIsResettingApp(true);
    try {
      await candidateApi.resetJobApplicationForTest(token, jobId);
      setSession(null);
      setDefenseInfo(null);
      setCompletedResult(null);
      setContent("");
      setStage("INTRO");
      await queryClient.invalidateQueries({ queryKey: ["candidate-applications", token] });
      toast.success(t("testMode.resetApplicationSuccess"));
    } catch (error) {
      toast.error(getErrorMessage(error, t("testMode.resetApplicationError")));
    } finally {
      setIsResettingApp(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isCandidateRole(user?.role)) {
    return <Navigate to={jobId ? `/jobs/${jobId}` : "/jobs"} replace />;
  }

  if (jobLoading || appsLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (jobError || !job) {
    return (
      <main className="min-h-screen bg-slate-50 py-12">
        <div className="container mx-auto max-w-xl px-4">
          <Card className="border-slate-200 p-6 text-center">
            <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-destructive" />
            <h1 className="text-xl font-bold text-slate-950">{t("microTask.intro.loadError")}</h1>
            <Button className="mt-5" variant="outline" onClick={() => navigate("/jobs")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("microTask.completed.browseJobs")}
            </Button>
          </Card>
        </div>
      </main>
    );
  }

  if (!job.blindModeEnabled) {
    return (
      <main className="min-h-screen bg-slate-50 py-12">
        <div className="container mx-auto max-w-xl px-4">
          <Card className="border-slate-200 p-6 text-center">
            <FileCode2 className="mx-auto mb-3 h-10 w-10 text-primary" />
            <h1 className="text-xl font-bold text-slate-950">{t("microTask.intro.notBlindTitle")}</h1>
            <p className="mt-2 text-sm text-slate-600">{t("microTask.intro.notBlindDesc")}</p>
            <Button className="mt-5" onClick={() => navigate(`/jobs/${job.id}`)}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("microTask.intro.backToJob")}
            </Button>
          </Card>
        </div>
      </main>
    );
  }

  const alreadyFinished =
    stage === "INTRO" &&
    existingApplication &&
    existingApplication.status !== "IN_PROGRESS" &&
    existingApplication.status !== "AWAITING_DEFENSE";

  const canResumeExisting =
    stage === "INTRO" &&
    existingApplication &&
    (existingApplication.status === "IN_PROGRESS" || existingApplication.status === "AWAITING_DEFENSE");

  const durationMinutes = session?.durationMinutes ?? job.microTask?.durationMinutes ?? 20;
  const isTimerDanger = remainingSeconds <= 120;
  const isTimerWarning = remainingSeconds > 120 && remainingSeconds <= 300;

  return (
    <main className="min-h-screen bg-slate-50 pb-12">
      {/* Compact Brand Header */}
      <section className="hero-gradient py-6 text-white shadow-sm">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-2 h-8 text-white hover:bg-white/10 hover:text-white"
                  onClick={() => navigate(`/jobs/${job.id}`)}
                >
                  <ArrowLeft className="mr-1.5 h-4 w-4" />
                  {t("microTask.intro.backToJob")}
                </Button>
                <Badge variant="outline" className="border-white/40 bg-white text-[#0F3EA3]">
                  <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                  {session?.anonymousCode
                    ? t("blindMode.badge.anonymousCode", { code: session.anonymousCode })
                    : t("blindMode.badge.label")}
                </Badge>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                {job.title}
              </h1>
              <p className="text-sm text-blue-100/90">
                {job.company || job.employerName || t("jobs.page.notProvided")}
              </p>
            </div>

            {stage === "IN_PROGRESS" && (
              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="status"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white"
                >
                  {autosaveState === "saving" ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{t("microTask.workspace.autosaveSaving")}</span>
                    </>
                  ) : autosaveState === "saved" && lastSavedAt ? (
                    <>
                      <Save className="h-3.5 w-3.5 text-emerald-300" />
                      <span>{t("microTask.workspace.autosaveSaved", { time: lastSavedAt })}</span>
                    </>
                  ) : autosaveState === "error" ? (
                    <>
                      <CloudOff className="h-3.5 w-3.5 text-[#F8CB44]" />
                      <span>{t("microTask.workspace.autosaveError")}</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>{t("microTask.workspace.autosaveIdle")}</span>
                    </>
                  )}
                </div>

                <div
                  role="timer"
                  aria-live="polite"
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-base font-bold tabular-nums shadow-sm",
                    isTimerDanger
                      ? "border-red-300 bg-red-50 text-red-700"
                      : isTimerWarning
                        ? "border-[#E7B008] bg-[#F8CB44] text-[#252D37]"
                        : "border-white/30 bg-white text-[#0F3EA3]",
                  )}
                >
                  <Clock className="h-4 w-4" />
                  <span>{formatCountdownSeconds(remainingSeconds)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-8">
        {alreadyFinished ? (
          <Card className="mx-auto max-w-2xl border-slate-200 p-6 text-center shadow-soft">
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-600" />
            <h2 className="text-xl font-bold text-slate-950">{t("microTask.intro.alreadyAppliedTitle")}</h2>
            <p className="mt-2 text-sm text-slate-600">{t("microTask.intro.alreadyAppliedDesc")}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {testMode && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isResettingApp}
                  onClick={() => void handleResetApplicationForTest()}
                  className="w-auto border-amber-400 bg-[#E7B008]/20 px-4 text-[#252D37] hover:bg-[#E7B008]/35"
                >
                  {isResettingApp ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  )}
                  {t("testMode.resetApplicationCta")}
                </Button>
              )}
              <Button asChild>
                <Link to="/applications">{t("microTask.completed.viewApplications")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/jobs">{t("microTask.completed.browseJobs")}</Link>
              </Button>
            </div>
          </Card>
        ) : stage === "INTRO" ? (
          <Card className="mx-auto max-w-3xl border-slate-200 bg-white shadow-soft">
            <CardHeader className="space-y-2 border-b border-slate-100 pb-5">
              <CardTitle className="text-2xl font-bold text-slate-950">
                {job.microTask?.title || t("microTask.intro.pageTitle")}
              </CardTitle>
              <CardDescription className="text-sm text-slate-600">
                {t("microTask.intro.subtitle")}
              </CardDescription>
              <div className="flex flex-wrap gap-2 pt-2">
                <Badge variant="outline" className="border-primary/30 bg-primary/10 text-[#0F3EA3]">
                  <Clock className="mr-1.5 h-3.5 w-3.5" />
                  {t("blindMode.jobDetail.durationLabel", { minutes: durationMinutes })}
                </Badge>
                {job.microTask?.taskFormat && (
                  <Badge variant="secondary">
                    {job.microTask.taskFormat === "CODE_EDITOR"
                      ? t("blindMode.jobDetail.formatCodeEditor")
                      : t("blindMode.jobDetail.formatTextMarkdown")}
                  </Badge>
                )}
                {job.microTask?.codeLanguage && (
                  <Badge variant="outline" className="font-mono">
                    {job.microTask.codeLanguage}
                  </Badge>
                )}
                <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                  {t("blindMode.badge.noCvRequired")}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-6 p-6">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5">
                <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                  {t("microTask.intro.rulesTitle")}
                </h2>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{t("microTask.intro.ruleTimer", { minutes: durationMinutes })}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Save className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{t("microTask.intro.ruleAutosave")}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E7B008]" />
                    <span>{t("microTask.intro.ruleDefense")}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{t("microTask.intro.ruleNoCv")}</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{t("microTask.intro.ruleZeroLeak")}</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <Button variant="outline" onClick={() => navigate(`/jobs/${job.id}`)}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  {t("microTask.intro.backToJob")}
                </Button>
                <Button
                  size="lg"
                  disabled={isStarting}
                  onClick={() => void handleStartOrResume()}
                  className="w-full gap-2 sm:w-auto"
                >
                  {isStarting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  <span>
                    {isStarting
                      ? t("microTask.intro.starting")
                      : canResumeExisting
                        ? t("microTask.intro.resumeButton")
                        : t("microTask.intro.startButton")}
                  </span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : stage === "IN_PROGRESS" && session ? (
          <div className="space-y-4">
            {testMode && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-[#E7B008]/15 px-4 py-3 text-xs text-[#252D37]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t("testMode.microTask.toolbarTitle")}
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                    <Switch
                      checked={ignoreTelemetryPenalties}
                      onCheckedChange={setIgnoreTelemetryPenalties}
                    />
                    <span>{t("testMode.microTask.ignoreFlagsLabel")}</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                    <Switch
                      checked={pauseAutoSubmit}
                      onCheckedChange={setPauseAutoSubmit}
                    />
                    <span>{t("testMode.viva.pauseAutoSubmitLabel")}</span>
                  </label>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleCopyPrompt()}
                  className="h-7 w-auto border-amber-400 bg-white px-2.5 text-xs text-[#252D37] hover:bg-amber-50"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("testMode.microTask.copyPrompt")}
                </Button>
              </div>
            )}

            {isTimerDanger && (
              <div
                role="alert"
                className="flex items-center gap-2.5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {isAutoSubmittingTask
                    ? t("microTask.workspace.autoSubmitting")
                    : t("microTask.workspace.timerWarning")}
                </span>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-[minmax(300px,420px)_1fr]">
              {/* Prompt Panel */}
              <Card className="h-fit border-slate-200 bg-white shadow-soft">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-bold text-slate-950">
                    {t("microTask.workspace.promptHeading")}: {session.title}
                  </CardTitle>
                </CardHeader>
                <Separator />
                <CardContent className="max-h-[540px] overflow-y-auto p-5">
                  <SafeMarkdownPreview
                    content={session.prompt}
                    emptyMessage={t("microTask.workspace.emptyPreview")}
                  />
                </CardContent>
              </Card>

              {/* Editor & Submit Panel */}
              <div className="space-y-4">
                <MicroTaskEditorPanel
                  taskFormat={session.taskFormat}
                  codeLanguage={session.codeLanguage}
                  starterCode={session.starterCode}
                  value={content}
                  onChange={setContent}
                  onPaste={telemetry.handlePaste}
                  disabled={isSubmittingTask}
                />

                <div className="flex flex-wrap items-center justify-end gap-3">
                  <Button
                    type="button"
                    size="lg"
                    disabled={isSubmittingTask}
                    onClick={() => setConfirmSubmitOpen(true)}
                    className="w-full gap-2 sm:w-auto"
                  >
                    {isSubmittingTask ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>
                      {isSubmittingTask
                        ? t("microTask.workspace.submitting")
                        : t("microTask.workspace.submitButton")}
                    </span>
                  </Button>
                </div>
              </div>
            </div>

            <AlertDialog open={confirmSubmitOpen} onOpenChange={setConfirmSubmitOpen}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("microTask.workspace.submitConfirmTitle")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {t("microTask.workspace.submitConfirmDesc")}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void handleSubmitTask(false)}>
                    {t("microTask.workspace.submitButton")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ) : stage === "AWAITING_DEFENSE" && defenseInfo ? (
          <MicroTaskDefenseStep
            anonymousCode={defenseInfo.anonymousCode}
            defenseQuestion={defenseInfo.question}
            initialRemainingSeconds={defenseInfo.remainingSeconds}
            isSubmitting={isSubmittingDefense}
            onSubmitDefense={handleSubmitDefense}
            testMode={testMode}
          />
        ) : stage === "COMPLETED" && completedResult ? (
          <Card className="mx-auto max-w-2xl border-slate-200 bg-white shadow-soft">
            <CardContent className="space-y-6 p-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-slate-950">{t("microTask.completed.title")}</h2>
                <p className="text-sm text-slate-600">{t("microTask.completed.subtitle")}</p>
              </div>

              <div className="grid gap-3 text-left sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t("microTask.completed.anonymousCodeLabel")}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-[#0F3EA3]">
                    {completedResult.anonymousCode}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {t("microTask.completed.slaDeadlineLabel")}
                  </div>
                  <div className="mt-1 text-base font-semibold text-slate-900">
                    {formatDateTime(completedResult.slaDeadlineAt, i18n.resolvedLanguage)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-[#2463EB]/25 bg-[#2463EB]/5 p-4 text-left text-sm text-slate-700">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{t("microTask.completed.zeroLeakReminder")}</span>
              </div>

              {completedResult.defenseMissed && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#E7B008] bg-[#E7B008]/20 p-4 text-left text-sm text-[#252D37]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{t("microTask.completed.defenseMissedNote")}</span>
                </div>
              )}

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {testMode && (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={isResettingApp}
                    onClick={() => void handleResetApplicationForTest()}
                    className="w-auto border-amber-400 bg-[#E7B008]/20 px-4 text-[#252D37] hover:bg-[#E7B008]/35"
                  >
                    {isResettingApp ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    )}
                    {t("testMode.resetApplicationCta")}
                  </Button>
                )}
                <Button asChild size="lg">
                  <Link to="/applications">{t("microTask.completed.viewApplications")}</Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/jobs">{t("microTask.completed.browseJobs")}</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </section>
    </main>
  );
};

export default MicroTaskWorkspacePage;
