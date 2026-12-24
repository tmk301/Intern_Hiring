import React, { useEffect, useMemo, useRef, useState } from "react";
import { BlindReviewTabEnd } from "@/features/recruiter/BlindReviewTabEnd";
import { useBlindReviewProgress } from "@/features/recruiter/useBlindReviewProgress";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Code2,
  EyeOff,
  FileText,
  History,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SafeMarkdownPreview } from "@/features/microtask/MicroTaskEditorPanel";
import {
  recruiterApi,
  type AuthenticityLevel,
  type CandidateApplication,
  type MicroTaskSubmissionRecruiterResponse,
  type SnapshotTimelineItem,
} from "@/lib/api";
import {
  getAllowedRecruiterTransitions,
  getAuthenticityBadgeClassName,
  getReviewStatusBadgeClassName,
  getReviewStatusTranslationKey,
} from "@/lib/dashboardStyles";
import { formatCountdownSeconds, formatDateTime, getErrorMessage } from "@/lib/formatters";

type BlindSubmissionReviewDialogProps = {
  open: boolean;
  token: string;
  application: CandidateApplication | null;
  actionBusy?: boolean;
  onOpenChange: (open: boolean) => void;
  onShortlist: (application: CandidateApplication) => Promise<void>;
  onAccept: (application: CandidateApplication) => Promise<void>;
  onRequestReject: (application: CandidateApplication) => void;
  onBlindReviewViewed: (jobId: string | number, applicationId: string | number) => void;
};

const getAuthenticityLabelKey = (level?: AuthenticityLevel | null) => {
  switch (level) {
    case "HIGH":
      return "microTask.review.levelHigh";
    case "MEDIUM":
      return "microTask.review.levelMedium";
    case "LOW":
      return "microTask.review.levelLow";
    default:
      return "sla.badge.noData";
  }
};

export const BlindSubmissionReviewDialog: React.FC<BlindSubmissionReviewDialogProps> = ({
  open,
  token,
  application,
  actionBusy = false,
  onOpenChange,
  onShortlist,
  onAccept,
  onRequestReject,
  onBlindReviewViewed,
}) => {
  const { t, i18n } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const reviewScrollRef = useRef<HTMLDivElement>(null);
  const review = useBlindReviewProgress(open, token, application?.jobId ?? null, application?.id ?? null, Boolean(application?.blindReviewViewedAt), onBlindReviewViewed);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [data, setData] = useState<MicroTaskSubmissionRecruiterResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState<SnapshotTimelineItem | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!open || !application || !token) return;

    let active = true;
    setLoading(true);
    setLoadError(null);
    setSelectedSnapshot(null);

    recruiterApi
      .getApplicationSubmission(token, application.jobId, application.id)
      .then(async (response) => {
        if (!active) return;
        setData(response);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = getErrorMessage(error, translateRef.current("microTask.review.loadError"));
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [application, open, reloadTick, token]);

  const effectiveStatus = data?.applicationStatus ?? application?.status;
  const effectiveIsBlind = data?.isBlind ?? Boolean(application?.isBlind);

  const allowedTransitions = useMemo(
    () =>
      getAllowedRecruiterTransitions({
        status: effectiveStatus,
        isBlind: effectiveIsBlind,
      }),
    [effectiveIsBlind, effectiveStatus],
  );

  const elapsedSeconds = useMemo(() => {
    if (!data?.startedAt || !data?.submittedAt) return null;
    const startMs = new Date(data.startedAt).getTime();
    const endMs = new Date(data.submittedAt).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return null;
    return Math.round((endMs - startMs) / 1000);
  }, [data?.startedAt, data?.submittedAt]);

  const handleShortlistClick = async () => {
    if (!application) return;
    await onShortlist(application);
    setReloadTick((prev) => prev + 1);
  };

  const handleAcceptClick = async () => {
    if (!application) return;
    await onAccept(application);
    setReloadTick((prev) => prev + 1);
  };

  const AuthenticityIcon =
    data?.authenticityLevel === "HIGH"
      ? ShieldCheck
      : data?.authenticityLevel === "LOW"
        ? ShieldAlert
        : AlertTriangle;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] max-w-4xl flex-col gap-0 overflow-hidden p-0" onOpenAutoFocus={(event) => { event.preventDefault(); titleRef.current?.focus(); }}>
        <DialogHeader className="shrink-0 border-b border-slate-200 px-4 py-4 pr-12 sm:px-6 sm:pr-12">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <DialogTitle ref={titleRef} tabIndex={-1} className="text-lg font-bold text-slate-900 outline-none">
              {t("microTask.review.dialogTitle")}
            </DialogTitle>
            {(data?.anonymousCode || application?.anonymousCode) && (
              <Badge
                variant="outline"
                className="border-[#2463EB]/30 bg-[#2463EB]/10 font-mono text-xs font-semibold text-primary-dark"
              >
                {t("blindMode.badge.anonymousCode", {
                  code: data?.anonymousCode || application?.anonymousCode,
                })}
              </Badge>
            )}
            {effectiveStatus && (
              <Badge variant="outline" className={getReviewStatusBadgeClassName(effectiveStatus)}>
                {t(`recruiter.applications.statuses.${getReviewStatusTranslationKey(effectiveStatus)}`)}
              </Badge>
            )}
          </div>
          <DialogDescription className="text-sm text-slate-600">
            {data?.taskTitle || application?.jobTitle || "-"}
            {data?.durationMinutes
              ? ` • ${t("blindMode.jobDetail.durationLabel", { minutes: data.durationMinutes })}`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <div ref={reviewScrollRef} data-review-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span>{t("common.loading")}</span>
            </div>
          ) : loadError || !data ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
              {loadError || t("microTask.review.loadError")}
            </div>
          ) : (
            <>
              {/* Identity / Zero-Leak Banner */}
              {data.isBlind && !data.unmasked ? (
                <div className="flex items-start gap-3 rounded-xl border border-[#2463EB]/30 bg-[#2463EB]/5 p-4 text-slate-900">
                  <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-primary-dark">
                      {t("microTask.review.blindBannerTitle")}
                    </p>
                    <p className="text-xs leading-5 text-slate-700">
                      {t("microTask.review.blindBannerDesc")}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-slate-900">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <Unlock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-emerald-900">
                          {t("microTask.review.unmaskedBannerTitle")}
                          {data.applicantName ? ` — ${data.applicantName}` : ""}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                          {data.applicantEmail && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                              {data.applicantEmail}
                            </span>
                          )}
                          {data.applicantPhone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                              {data.applicantPhone}
                            </span>
                          )}
                          {data.unmaskedAt && (
                            <span className="text-slate-500">
                              {t("microTask.review.unmaskedAtLabel", {
                                date: formatDateTime(data.unmaskedAt, i18n.resolvedLanguage),
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {data.appliedCvUrl ? (
                      <Button asChild size="sm" variant="outline" className="shrink-0 bg-white">
                        <a href={data.appliedCvUrl} target="_blank" rel="noopener noreferrer">
                          <FileText className="mr-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                          {t("microTask.review.viewCv")}
                        </a>
                      </Button>
                    ) : (
                      <p className="max-w-xs text-xs text-slate-600">
                        {t("microTask.review.noCvNotice")}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 3 Tabs: Submission & Rubric / 60s Follow-up / Authenticity & Timeline */}
              <Tabs defaultValue="submission" onValueChange={() => { if (reviewScrollRef.current) reviewScrollRef.current.scrollTop = 0; }} className="w-full">
                <TabsList className="grid w-full grid-cols-1 gap-1 sm:grid-cols-3 h-auto p-1">
                  <TabsTrigger value="submission" className="group gap-1.5 whitespace-normal text-xs hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:text-white sm:text-sm">
                    <ClipboardCheck className="h-4 w-4 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
                    {t("microTask.review.tabSubmission")}
                  </TabsTrigger>
                  <TabsTrigger value="defense" className="group gap-1.5 whitespace-normal text-xs hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:text-white sm:text-sm">
                    <MessageSquare className="h-4 w-4 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
                    {t("microTask.review.tabDefense")}
                  </TabsTrigger>
                  <TabsTrigger value="authenticity" className="group gap-1.5 whitespace-normal text-xs hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:text-white sm:text-sm">
                    <History className="h-4 w-4 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />
                    {t("microTask.review.tabAuthenticity")}
                  </TabsTrigger>
                </TabsList>

                {/* Tab 1: Submission & Rubric */}
                <TabsContent value="submission" className="mt-4 space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                      {t("microTask.review.rubricTitle")}
                    </h4>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">
                      {data.evaluationRubric?.trim() || t("microTask.review.noRubric")}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        {t("microTask.review.submissionContentTitle")}
                      </h4>
                      <Badge
                        variant="outline"
                        className="border-slate-200 bg-white text-xs text-slate-700"
                      >
                        {data.taskFormat === "CODE_EDITOR" ? (
                          <Code2 className="mr-1 h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        ) : (
                          <FileText className="mr-1 h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        )}
                        {data.taskFormat === "CODE_EDITOR"
                          ? data.codeLanguage || t("blindMode.jobDetail.formatCodeEditor")
                          : t("blindMode.jobDetail.formatTextMarkdown")}
                      </Badge>
                    </div>

                    {!data.content?.trim() ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm italic text-muted-foreground">
                        {t("microTask.review.emptySubmission")}
                      </div>
                    ) : data.taskFormat === "CODE_EDITOR" ? (
                      <pre className="max-h-96 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-6 text-slate-100">
                        <code>{data.content}</code>
                      </pre>
                    ) : (
                      <div className="max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4">
                        <SafeMarkdownPreview
                          content={data.content}
                          emptyMessage={t("microTask.review.emptySubmission")}
                        />
                      </div>
                    )}
                  </div>
                {data.isBlind && !data.unmasked && <BlindReviewTabEnd tab={1} onVisible={review.record} />}
                </TabsContent>

                {/* Tab 2: 60s Follow-up Defense */}
                <TabsContent value="defense" className="mt-4 space-y-4">
                  <div className="rounded-xl border border-[#2463EB]/20 bg-blue-50/40 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-primary-dark">
                        {t("microTask.review.defenseQuestionTitle")}
                      </h4>
                      {data.defenseSource && (
                        <Badge
                          variant="outline"
                          className={
                            data.defenseSource === "LLM_GEMINI"
                              ? "border-[#2463EB]/30 bg-[#2463EB]/10 text-primary-dark"
                              : "border-slate-300 bg-white text-slate-700"
                          }
                        >
                          <Bot className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          {data.defenseSource === "LLM_GEMINI"
                            ? t("microTask.review.defenseSourceAi")
                            : t("microTask.review.defenseSourceFallback")}
                        </Badge>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-sm font-medium leading-6 text-slate-900">
                      {data.defenseQuestion || "-"}
                    </p>
                    {(data.defenseStartedAt || data.defenseSubmittedAt) && (
                      <p className="text-xs text-slate-600">
                        {t("microTask.review.defenseTiming", {
                          started: formatDateTime(data.defenseStartedAt, i18n.resolvedLanguage),
                          submitted: formatDateTime(data.defenseSubmittedAt, i18n.resolvedLanguage),
                        })}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      {t("microTask.review.defenseAnswerTitle")}
                    </h4>
                    {data.defenseAnswer?.trim() ? (
                      <div className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-800">
                        {data.defenseAnswer}
                      </div>
                    ) : (
                      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t("microTask.review.defenseMissedAnswer")}</span>
                      </div>
                    )}
                  </div>
                {data.isBlind && !data.unmasked && <BlindReviewTabEnd tab={2} onVisible={review.record} />}
                </TabsContent>

                {/* Tab 3: Process Signals & Snapshot Timeline */}
                <TabsContent value="authenticity" className="mt-4 space-y-4">
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-slate-900">
                        {t("microTask.review.authenticityTitle")}
                      </h4>
                      <p className="text-xs text-slate-600">
                        {t("microTask.review.telemetryMaxPaste", {
                          chars: data.maxPasteChars ?? 0,
                        })}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className={`px-3 py-1 text-xs font-semibold ${getAuthenticityBadgeClassName(data.authenticityLevel)}`}
                    >
                      <AuthenticityIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      {t(getAuthenticityLabelKey(data.authenticityLevel))}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                      <p className="text-xs text-muted-foreground">
                        {t("microTask.review.telemetryPasteEvents")}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        {data.totalPasteEvents ?? 0}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                      <p className="text-xs text-muted-foreground">
                        {t("microTask.review.telemetryTabSwitches")}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        {data.totalTabSwitches ?? 0}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                      <p className="text-xs text-muted-foreground">
                        {t("microTask.review.telemetryDuration")}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-slate-900">
                        <Clock className="h-5 w-5 text-primary" aria-hidden="true" />
                        {elapsedSeconds !== null ? formatCountdownSeconds(elapsedSeconds) : "-"}
                      </p>
                    </div>
                  </div>

                  {/* Authenticity Flags */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      {t("microTask.review.flagsTitle")}
                    </h4>
                    {!data.authenticityFlags || data.authenticityFlags.length === 0 ? (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t("microTask.review.noFlags")}</span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {data.authenticityFlags.map((flag) => (
                          <Badge
                            key={flag}
                            variant="outline"
                            className="border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
                          >
                            <AlertTriangle className="mr-1.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {t(`microTask.authenticityFlags.${flag}`, { defaultValue: flag })}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Snapshot Timeline */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      {t("microTask.review.timelineTitle")}
                    </h4>
                    {!data.snapshots || data.snapshots.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-muted-foreground">
                        {t("microTask.review.timelineEmpty")}
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("microTask.review.timelineSeq")}</TableHead>
                              <TableHead>{t("microTask.review.timelineTime")}</TableHead>
                              <TableHead>{t("microTask.review.timelineLength")}</TableHead>
                              <TableHead>{t("microTask.review.timelineDelta")}</TableHead>
                              <TableHead>{t("microTask.review.timelinePaste")}</TableHead>
                              <TableHead>{t("microTask.review.timelineTabs")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {data.snapshots.map((snap) => {
                              const isSelected = selectedSnapshot?.seqNo === snap.seqNo;
                              return (
                                <TableRow
                                  key={snap.seqNo}
                                  className={`cursor-pointer ${isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"}`}
                                  onClick={() =>
                                    setSelectedSnapshot((current) =>
                                      current?.seqNo === snap.seqNo ? null : snap,
                                    )
                                  }
                                >
                                  <TableCell className="font-mono text-xs font-semibold">
                                    #{snap.seqNo}
                                  </TableCell>
                                  <TableCell className="text-xs text-slate-600">
                                    {formatDateTime(snap.capturedAt, i18n.resolvedLanguage)}
                                  </TableCell>
                                  <TableCell className="text-xs">{snap.contentLength}</TableCell>
                                  <TableCell className="text-xs font-medium">
                                    {snap.deltaChars >= 0 ? `+${snap.deltaChars}` : snap.deltaChars}
                                  </TableCell>
                                  <TableCell className="text-xs">
                                    {snap.pasteEventsDelta > 0 ? (
                                      <span className="font-semibold text-red-700">
                                        {snap.pasteEventsDelta} ({snap.maxPasteCharsDelta})
                                      </span>
                                    ) : (
                                      "0"
                                    )}
                                  </TableCell>
                                  <TableCell className="text-xs">{snap.tabSwitchesDelta}</TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    )}

                    {selectedSnapshot && (
                      <div className="space-y-1.5 rounded-xl border border-[#2463EB]/25 bg-slate-50 p-3.5">
                        <p className="text-xs font-bold text-primary-dark">
                          {t("microTask.review.timelinePreviewTitle", { seq: selectedSnapshot.seqNo })}
                        </p>
                        {selectedSnapshot.contentSnapshot ? (
                          <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800">
                            {selectedSnapshot.contentSnapshot}
                          </pre>
                        ) : (
                          <p className="text-xs italic text-muted-foreground">
                            {t("microTask.review.timelineNoSnapshot")}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                {data.isBlind && !data.unmasked && <BlindReviewTabEnd tab={3} onVisible={review.record} />}
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>

        {data?.isBlind && !data.unmasked && !review.complete && <p className="border-t px-6 py-2 text-sm text-muted-foreground">{t("recruiter.applications.reviewAllTabs", { count: [1, 2, 4].filter((bit) => review.tabs & bit).length })}</p>}
        <DialogFooter className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.close")}
          </Button>
          {application && data && !loading && !loadError && allowedTransitions.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {allowedTransitions.includes("REJECTED") && (
                <Button
                  type="button"
                  variant="outline"
                  className="border-red-200 text-red-700 hover:border-red-600 hover:bg-red-600 hover:text-white"
                  disabled={actionBusy || (data.isBlind && !data.unmasked && !review.complete)}
                  onClick={() => onRequestReject(application)}
                >
                  <XCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  {t("microTask.cta.rejectCandidate")}
                </Button>
              )}
              {allowedTransitions.includes("SHORTLISTED") && (
                <Button
                  type="button"
                  variant="cta"
                  disabled={actionBusy || (data.isBlind && !data.unmasked && !review.complete)}
                  onClick={handleShortlistClick}
                >
                  {actionBusy ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Unlock className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  )}
                  {effectiveIsBlind && !data?.unmasked
                    ? t("microTask.cta.shortlistAndUnmask")
                    : t("microTask.cta.shortlist")}
                </Button>
              )}
              {allowedTransitions.includes("ACCEPTED") && (
                <Button
                  type="button"
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                  disabled={actionBusy || (data.isBlind && !data.unmasked && !review.complete)}
                  onClick={handleAcceptClick}
                >
                  {actionBusy ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  )}
                  {t("microTask.cta.acceptCandidate")}
                </Button>
              )}
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
