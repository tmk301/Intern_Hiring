import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BlindReviewTabEnd } from "@/features/recruiter/BlindReviewTabEnd";
import { useBlindReviewProgress } from "@/features/recruiter/useBlindReviewProgress";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Unlock,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SafeMarkdownPreview } from "@/features/microtask/MicroTaskEditorPanel";
import { formatFocusTagLabel } from "@/features/studio/studioTemplates";
import {
  localizeArchitectureDigest,
  localizeHeadlineRole,
  localizeProofBlindTitle,
} from "@/features/passport/blindDisplayFormatters";
import { useAuth } from "@/context/AuthContext";
import { getAllowedRecruiterTransitions, getReviewStatusTranslationKey } from "@/lib/dashboardStyles";
import { isUserMember } from "@/lib/api";
import { recruiterApi } from "@/api/recruiter";
import type {
  AuthenticationVerdict,
  RecruiterBlindDossierResponse,
} from "@/api/blindPassport";

const chartAxis = { stroke: "hsl(var(--muted-foreground))", tick: { fontSize: 11 } };
const chartTooltip = {
  contentStyle: {
    backgroundColor: "hsl(var(--popover))",
    color: "hsl(var(--popover-foreground))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "var(--radius)",
  },
  itemStyle: { color: "hsl(var(--popover-foreground))" },
  cursor: { fill: "hsl(var(--muted))" },
};

const DEFAULT_RUBRIC_TAGS = [
  "System Thinking",
  "Code & Deliverable Quality",
  "Problem Solving",
  "Communication Clarity",
];

type BlindAssessmentCockpitDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: string;
  jobId: number | null;
  applicationId: number | null;
  onStatusUpdated: () => void;
  onRequestReject: (applicationId: number) => void;
  alreadyViewed: boolean;
  onBlindReviewViewed: (jobId: string | number, applicationId: string | number) => void;
};

const verdictBadgeClasses = (verdict: AuthenticationVerdict | null) => {
  switch (verdict) {
    case "VERIFIED_AUTHOR":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "LIKELY_AUTHENTIC":
      return "border-blue-200 bg-blue-50 text-primary-dark";
    case "NEEDS_LIVE_CHECK":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "SUSPICIOUS_ASSISTANCE":
      return "border-red-200 bg-red-50 text-red-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
};

export function BlindAssessmentCockpitDialog({
  open,
  onOpenChange,
  token,
  jobId,
  applicationId,
  onStatusUpdated,
  onRequestReject,
  onBlindReviewViewed,
  alreadyViewed,
}: BlindAssessmentCockpitDialogProps) {
  const { t, i18n } = useTranslation();
  const translateRef = useRef(t);
  translateRef.current = t;
  const reviewScrollRef = useRef<HTMLDivElement>(null);
  const review = useBlindReviewProgress(open, token, jobId, applicationId, alreadyViewed, onBlindReviewViewed);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const dossierRequestRef = useRef(0);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPartner = isUserMember(user);
  const [dossier, setDossier] = useState<RecruiterBlindDossierResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);
  const [savingRubric, setSavingRubric] = useState(false);
  const [rubricScores, setRubricScores] = useState<Record<string, number>>({});
  const [rubricNote, setRubricNote] = useState("");

  const loadDossier = useCallback(async () => {
    if (!token || !jobId || !applicationId) return;
    const requestId = ++dossierRequestRef.current;
    setLoading(true);
    setDossier(null);
    try {
      const data = await recruiterApi.getApplicationDossier(token, jobId, applicationId);
      if (requestId !== dossierRequestRef.current) return;
      setDossier(data);
      const tags =
        data.evaluationFocusTags && data.evaluationFocusTags.length > 0
          ? data.evaluationFocusTags
          : DEFAULT_RUBRIC_TAGS;
      const initialScores: Record<string, number> = {};
      tags.forEach((tag) => {
        const existing = data.rubricScores?.[tag];
        initialScores[tag] = typeof existing === "number" ? existing : 70;
      });
      setRubricScores(initialScores);
      setRubricNote(data.rubricNote || "");
    } catch (error) {
      if (requestId === dossierRequestRef.current) toast.error(error instanceof Error ? error.message : translateRef.current("cockpit.loadError"));
    } finally {
      if (requestId === dossierRequestRef.current) setLoading(false);
    }
  }, [token, jobId, applicationId]);

  useEffect(() => {
    if (open && jobId && applicationId) {
      void loadDossier();
    }
    return () => { dossierRequestRef.current += 1; };
  }, [open, jobId, applicationId, loadDossier]);

  const rubricTags = useMemo(() => {
    if (dossier?.evaluationFocusTags && dossier.evaluationFocusTags.length > 0) {
      return dossier.evaluationFocusTags;
    }
    return DEFAULT_RUBRIC_TAGS;
  }, [dossier]);

  const rubricAverage = useMemo(() => {
    const vals = rubricTags.map((tag) => rubricScores[tag] ?? 0);
    if (vals.length === 0) return 0;
    return Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length);
  }, [rubricTags, rubricScores]);

  const axesChartData = useMemo(() => {
    const breakdown = dossier?.authenticityProof?.scoreBreakdown;
    if (!breakdown) return [];
    return [
      {
        name: t("viva.axes.architecturalOwnership"),
        score: breakdown.architecturalOwnership,
        fill: "#2463EB",
      },
      {
        name: t("viva.axes.edgeCaseReasoning"),
        score: breakdown.edgeCaseReasoning,
        fill: "hsl(var(--link-strong))",
      },
      {
        name: t("viva.axes.behavioralAuthenticity"),
        score: breakdown.behavioralAuthenticity,
        fill: "#21C45D",
      },
    ];
  }, [dossier, t]);

  const turnRhythmChartData = useMemo(() => {
    const turns = dossier?.authenticityProof?.turns ?? [];
    return turns.map((turn) => ({
      turn: `T${turn.turnNumber}`,
      turnScore: turn.turnScore ?? 0,
      latencySec:
        turn.firstKeyLatencyMs != null ? Number((turn.firstKeyLatencyMs / 1000).toFixed(1)) : 0,
    }));
  }, [dossier]);

  const handleSaveRubric = async () => {
    if (!jobId || !applicationId) return;
    setSavingRubric(true);
    try {
      const updated = await recruiterApi.updateRubricScores(token, jobId, applicationId, {
        scores: rubricScores,
        note: rubricNote.trim() || null,
      });
      setDossier(updated);
      toast.success(t("cockpit.saveRubricSuccess"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("cockpit.saveRubricError"));
    } finally {
      setSavingRubric(false);
    }
  };

  const handleStatusChange = async (nextStatus: "SHORTLISTED" | "ACCEPTED") => {
    if (!jobId || !applicationId) return;
    setActing(true);
    try {
      await recruiterApi.updateApplicationStatus(token, jobId, applicationId, nextStatus);
      toast.success(t("microTask.review.shortlistSuccessToast"));
      await loadDossier();
      onStatusUpdated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("cockpit.loadError"));
    } finally {
      setActing(false);
    }
  };

  const handleExportDossier = () => {
    if (!dossier) return;
    if (!isPartner) {
      toast.info(t("partnerPerks.partnerOnlyToast"));
      onOpenChange(false);
      navigate("/purchase");
      return;
    }
    const label = dossier.unmasked && dossier.applicantName
      ? `${dossier.applicantName} (${dossier.anonymousCode || `#${dossier.applicationId}`})`
      : dossier.anonymousCode || `#${dossier.applicationId}`;
    const statusLabel = t(`recruiter.applications.statuses.${getReviewStatusTranslationKey(dossier.applicationStatus)}`, {
      defaultValue: dossier.applicationStatus,
    });
    const notAvailable = t("cockpit.exportMd.notAvailable");
    const verdictLabel = dossier.authenticityProof?.verdict
      ? t(`viva.verdicts.${dossier.authenticityProof.verdict}`, {
          defaultValue: dossier.authenticityProof.verdict,
        })
      : notAvailable;
    const lines = [
      `# ${t("cockpit.exportMd.title", { label })}`,
      `- ${t("cockpit.exportMd.job")}: ${dossier.jobTitle}`,
      `- ${t("cockpit.exportMd.status")}: ${statusLabel}`,
      `- ${t("cockpit.exportMd.rubricAvg")}: ${rubricAverage}/100`,
      `- ${t("cockpit.exportMd.skills")}: ${(dossier.blindCv?.skills ?? []).join(", ") || notAvailable}`,
      dossier.authenticityProof
        ? `- ${t("cockpit.exportMd.vivaScore")}: ${dossier.authenticityProof.authenticityScore ?? 0}/100 (${verdictLabel})`
        : `- ${t("cockpit.exportMd.vivaScore")}: ${notAvailable}`,
      dossier.rubricNote ? `- ${t("cockpit.exportMd.note")}: ${dossier.rubricNote}` : "",
    ].filter(Boolean);

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `blind-dossier-${dossier.anonymousCode || dossier.applicationId}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(t("partnerPerks.exportSuccess"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] max-w-5xl flex-col gap-0 overflow-hidden p-0" onOpenAutoFocus={(event) => { event.preventDefault(); titleRef.current?.focus(); }}>
        <DialogHeader className="shrink-0 border-b border-slate-200 px-4 py-4 pr-12 sm:px-6 sm:pr-12">
          <DialogTitle ref={titleRef} tabIndex={-1} className="flex flex-wrap items-center gap-2 text-lg text-foreground outline-none">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <span>{t("cockpit.dialogTitle")}</span>
            {dossier?.anonymousCode && (
              <Badge className="border border-blue-200 bg-blue-50 font-mono text-primary-dark">
                {dossier.anonymousCode}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {dossier
              ? `${dossier.jobTitle} • ${t(`recruiter.applications.statuses.${getReviewStatusTranslationKey(dossier.applicationStatus)}`, { defaultValue: dossier.applicationStatus })}`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <div ref={reviewScrollRef} data-review-scroll className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-primary" />
            </div>
          ) : !dossier ? (
            <p className="py-10 text-center text-sm text-slate-500">{t("cockpit.loadError")}</p>
          ) : (
            <div className="space-y-5">
              {dossier.isBlind && !dossier.unmasked ? (
                <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-4 text-sm text-primary-dark">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-semibold">{t("cockpit.blindBannerTitle")}</p>
                    <p className="mt-0.5 text-xs text-slate-700">{t("cockpit.blindBannerDesc")}</p>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                        <Unlock className="h-4 w-4" />
                        {t("cockpit.unmaskedBannerTitle")}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-sm text-foreground">
                        <span className="font-medium">{dossier.applicantName || "—"}</span>
                        {dossier.applicantEmail && (
                          <span className="inline-flex items-center gap-1 text-slate-700">
                            <Mail className="h-3.5 w-3.5 text-primary" />
                            {dossier.applicantEmail}
                          </span>
                        )}
                        {dossier.applicantPhone && (
                          <span className="inline-flex items-center gap-1 text-slate-700">
                            <Phone className="h-3.5 w-3.5 text-primary" />
                            {dossier.applicantPhone}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {dossier.appliedCvUrl && (
                        <Button variant="outline" size="sm" className="w-auto px-3" asChild>
                          <a
                            href={dossier.appliedCvUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {t("cockpit.openOriginalCv")}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      )}
                      {dossier.authenticityProof?.originalUrl && (
                        <Button variant="outline" size="sm" className="w-auto px-3" asChild>
                          <a
                            href={dossier.authenticityProof.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {t("cockpit.openOriginalArtifact")}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <Tabs defaultValue="blind-cv" onValueChange={() => { if (reviewScrollRef.current) reviewScrollRef.current.scrollTop = 0; }} className="space-y-4">
                <TabsList className="grid h-auto w-full grid-cols-1 gap-1 bg-slate-100 p-1 sm:grid-cols-3">
                  <TabsTrigger value="blind-cv" className="group gap-1.5 whitespace-normal hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:text-white"><FileText className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />{t("cockpit.tabBlindCv")}</TabsTrigger>
                  <TabsTrigger value="viva" className="group gap-1.5 whitespace-normal hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:text-white"><MessageSquare className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />{t("cockpit.tabVivaReport")}</TabsTrigger>
                  <TabsTrigger value="rubric" className="group gap-1.5 whitespace-normal hover:bg-primary hover:text-white data-[state=active]:bg-primary data-[state=active]:text-white"><ClipboardCheck className="h-4 w-4 shrink-0 text-primary group-hover:text-white group-data-[state=active]:text-white" aria-hidden="true" />{t("cockpit.tabRubric")}</TabsTrigger>
                </TabsList>

                <TabsContent value="blind-cv" className="space-y-4">
                  {dossier.blindCv ? (
                    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h3 className="text-base font-semibold text-foreground">
                          {dossier.blindCv.headlineRole
                            ? localizeHeadlineRole(dossier.blindCv.headlineRole, t)
                            : dossier.anonymousCode}
                        </h3>
                        <Badge className="border border-emerald-200 bg-emerald-50 text-emerald-700">
                          <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                          {t("blindPassport.totalRedactedBadge", {
                            count: dossier.blindCv.redactedCount,
                          })}
                        </Badge>
                      </div>

                      {dossier.blindCv.summaryBlind && (
                        <p className="text-sm leading-relaxed text-slate-700">
                          {dossier.blindCv.summaryBlind}
                        </p>
                      )}

                      {dossier.blindCv.skills.length > 0 && (
                        <div className="space-y-1.5">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {t("blindPassport.cvSections.skills")}
                          </h4>
                          <div className="flex flex-wrap gap-1.5">
                            {dossier.blindCv.skills.map((skill) => (
                              <Badge
                                key={skill}
                                variant="secondary"
                                className="border border-blue-100 bg-blue-50 text-primary-dark"
                              >
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {dossier.blindCv.projects.length > 0 && (
                        <div className="space-y-2.5">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {t("blindPassport.cvSections.projects")}
                          </h4>
                          {dossier.blindCv.projects.map((proj, idx) => (
                            <div key={idx} className="rounded-lg border border-slate-200 p-3">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-medium text-foreground">{proj.title}</span>
                                <span className="text-xs text-slate-500">{proj.duration}</span>
                              </div>
                              {proj.role && (
                                <p className="text-xs font-medium text-primary">{proj.role}</p>
                              )}
                              {proj.highlights.length > 0 && (
                                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-700">
                                  {proj.highlights.map((hl, hIdx) => (
                                    <li key={hIdx}>{hl}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {dossier.blindCv.experience.length > 0 && (
                        <div className="space-y-2.5">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {t("blindPassport.cvSections.experience")}
                          </h4>
                          {dossier.blindCv.experience.map((exp, idx) => (
                            <div key={idx} className="rounded-lg border border-slate-200 p-3">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-medium text-foreground">{exp.role}</span>
                                <span className="text-xs text-slate-500">{exp.duration}</span>
                              </div>
                              {exp.organizationDescriptor && (
                                <p className="text-xs text-slate-600">
                                  {exp.organizationDescriptor}
                                </p>
                              )}
                              {exp.highlights.length > 0 && (
                                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-700">
                                  {exp.highlights.map((hl, hIdx) => (
                                    <li key={hIdx}>{hl}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                      {t("cockpit.noBlindCv")}
                    </div>
                  )}
                {dossier.isBlind && !dossier.unmasked && <BlindReviewTabEnd tab={1} onVisible={review.record} />}
                </TabsContent>

                <TabsContent value="viva" className="space-y-4">
                  {dossier.authenticityProof ? (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 font-semibold text-foreground">
                            <Award className="h-4 w-4 text-primary" />
                            {localizeProofBlindTitle(
                              dossier.authenticityProof.blindTitle,
                              i18n.resolvedLanguage,
                            )}
                          </div>
                          <div className="text-xs text-slate-600">
                            {t(`viva.artifactTypes.${dossier.authenticityProof.artifactType}`)} •{" "}
                            {t("viva.scoreLabel", {
                              score: dossier.authenticityProof.authenticityScore ?? 0,
                            })}
                          </div>
                        </div>
                        {dossier.authenticityProof.verdict && (
                          <Badge
                            className={`inline-flex items-center gap-1.5 border ${verdictBadgeClasses(dossier.authenticityProof.verdict)}`}
                          >
                            {dossier.authenticityProof.verdict === "SUSPICIOUS_ASSISTANCE" ? (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            {t(`viva.verdicts.${dossier.authenticityProof.verdict}`)}
                          </Badge>
                        )}
                      </div>

                      {dossier.authenticityProof.authenticityFlags.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-amber-800">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                            <AlertTriangle className="h-4 w-4" />
                            {t("microTask.review.flagsTitle")}
                          </div>
                          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                            {dossier.authenticityProof.authenticityFlags.map((flag) => {
                              const key = `viva.flags.${flag}`;
                              const label = t(key);
                              return <li key={flag}>{label === key ? flag : label}</li>;
                            })}
                          </ul>
                        </div>
                      )}

                      <div className="grid gap-4 lg:grid-cols-2">
                        {axesChartData.length > 0 && (
                          <div className="rounded-lg border border-slate-200 bg-white p-4">
                            <h4 className="mb-3 text-sm font-semibold text-foreground">
                              {t("cockpit.chartAxesTitle")}
                            </h4>
                            <div className="h-56 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={axesChartData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                  <XAxis dataKey="name" {...chartAxis} />
                                  <YAxis domain={[0, 100]} {...chartAxis} />
                                  <Tooltip {...chartTooltip} />
                                  <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                                    {axesChartData.map((entry, idx) => (
                                      <Cell key={idx} fill={entry.fill} />
                                    ))}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}

                        {turnRhythmChartData.length > 0 && (
                          <div className="rounded-lg border border-slate-200 bg-white p-4">
                            <h4 className="mb-3 text-sm font-semibold text-foreground">
                              {t("cockpit.chartRhythmTitle")}
                            </h4>
                            <div className="h-56 w-full">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={turnRhythmChartData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                  <XAxis dataKey="turn" {...chartAxis} />
                                  <YAxis {...chartAxis} />
                                  <Tooltip {...chartTooltip} />
                                  <Legend wrapperStyle={{ fontSize: 11 }} />
                                  <Bar
                                    dataKey="turnScore"
                                    name={t("cockpit.chartTurnScoreLegend")}
                                    fill="hsl(var(--link))"
                                    radius={[4, 4, 0, 0]}
                                  />
                                  <Bar
                                    dataKey="latencySec"
                                    name={t("cockpit.chartLatencyLegend")}
                                    fill="#E7B008"
                                    radius={[4, 4, 0, 0]}
                                  />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}
                      </div>

                      {dossier.authenticityProof.anonymousArchitectureDigest && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {t("viva.digestTitle")}
                          </h4>
                          <SafeMarkdownPreview
                            content={localizeArchitectureDigest(
                              dossier.authenticityProof.anonymousArchitectureDigest,
                              i18n.resolvedLanguage,
                            )}
                            emptyMessage=""
                          />
                        </div>
                      )}

                      <div className="space-y-3">
                        <h4 className="text-sm font-semibold text-foreground">
                          {t("cockpit.transcriptTitle")}
                        </h4>
                        {dossier.authenticityProof.turns.map((turn) => (
                          <div
                            key={turn.turnNumber}
                            className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <Badge variant="outline" className="text-primary-dark">
                                {t(`viva.dimensions.${turn.focusDimension}`)}
                              </Badge>
                              <span className="font-mono text-xs text-slate-600">
                                {t("cockpit.turnTelemetrySummary", {
                                  score: turn.turnScore ?? 0,
                                  pasteChars: turn.pasteChars,
                                  tabSwitches: turn.tabSwitches,
                                })}
                              </span>
                            </div>
                            {turn.referenceExcerpt && (
                              <details className="overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-xs">
                                <summary className="cursor-pointer select-none px-3 py-1.5 font-medium text-primary-dark hover:bg-blue-50/50">
                                  {t("cockpit.viewReferencedExcerpt", {
                                    path: turn.referencePath || `#${turn.turnNumber}`,
                                  })}
                                </summary>
                                <pre className="max-h-48 overflow-auto border-t border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-100 whitespace-pre-wrap break-words">
                                  <code>{turn.referenceExcerpt}</code>
                                </pre>
                              </details>
                            )}
                            <p className="text-slate-800">
                              <strong className="text-foreground">
                                {t("cockpit.turnQuestionLabel")}{" "}
                              </strong>
                              {turn.questionText}
                            </p>
                            <p className="rounded bg-slate-50 p-2.5 text-slate-700">
                              <strong className="text-foreground">
                                {t("cockpit.turnAnswerLabel")}{" "}
                              </strong>
                              {turn.answerText || "—"}
                            </p>
                            {turn.aiObservation && (
                              <p className="text-xs text-slate-600">
                                <strong>{t("cockpit.turnObservationLabel")} </strong>
                                {turn.aiObservation}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                      {t("cockpit.noVivaProof")}
                    </div>
                  )}
                {dossier.isBlind && !dossier.unmasked && <BlindReviewTabEnd tab={2} onVisible={review.record} />}
                </TabsContent>

                <TabsContent value="rubric" className="space-y-4">
                  <div className="space-y-5 rounded-lg border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <h3 className="text-base font-semibold text-foreground">
                        {t("cockpit.rubricTitle")}
                      </h3>
                      <Badge className="border border-blue-200 bg-blue-50 font-mono text-sm text-primary-dark">
                        {t("cockpit.rubricAvgLabel")}: {rubricAverage}/100
                      </Badge>
                    </div>

                    <div className="space-y-4">
                      {rubricTags.map((tag) => {
                        const value = rubricScores[tag] ?? 70;
                        return (
                          <div key={tag} className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-foreground">
                                {formatFocusTagLabel(tag, t)}
                              </span>
                              <span className="font-mono font-semibold text-primary">
                                {value}/100
                              </span>
                            </div>
                            <Slider
                              min={0}
                              max={100}
                              step={5}
                              value={[value]}
                              onValueChange={(vals) =>
                                setRubricScores((prev) => ({ ...prev, [tag]: vals[0] ?? 70 }))
                              }
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="cockpit-rubric-note">{t("cockpit.rubricNoteLabel")}</Label>
                      <Textarea
                        id="cockpit-rubric-note"
                        rows={3}
                        value={rubricNote}
                        onChange={(e) => setRubricNote(e.target.value)}
                        placeholder={t("cockpit.rubricNotePlaceholder")}
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        onClick={() => void handleSaveRubric()}
                        disabled={savingRubric || (dossier.isBlind && !dossier.unmasked && !review.complete)}
                        className="w-auto bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3]"
                      >
                        {savingRubric ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            {t("cockpit.savingRubric")}
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4" />
                            {t("cockpit.saveRubricButton")}
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                {dossier.isBlind && !dossier.unmasked && <BlindReviewTabEnd tab={3} onVisible={review.record} />}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </div>

        {dossier?.isBlind && !dossier.unmasked && !review.complete && <p className="border-t px-6 py-2 text-sm text-muted-foreground">{t("recruiter.applications.reviewAllTabs", { count: [1, 2, 4].filter((bit) => review.tabs & bit).length })}</p>}
        <DialogFooter className="shrink-0 gap-2 border-t border-slate-200 bg-white px-4 py-3 sm:justify-between sm:px-6">
          <div className="flex flex-wrap gap-2">
            {dossier && getAllowedRecruiterTransitions({ status: dossier.applicationStatus, isBlind: dossier.isBlind }).includes("REJECTED") && (
              <Button
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onRequestReject(dossier.applicationId);
                }}
                disabled={acting || (dossier.isBlind && !dossier.unmasked && !review.complete)}
                className="w-auto border-red-200 px-4 text-red-700 hover:border-red-600 hover:bg-red-600 hover:text-white"
              >
                <XCircle className="h-4 w-4" />
                {t("microTask.cta.rejectCandidate")}
              </Button>
            )}
            {dossier && (
              <Button
                variant="outline"
                onClick={handleExportDossier}
                disabled={dossier.isBlind && !dossier.unmasked && !review.complete}
                className="w-auto border-slate-300 px-4 text-slate-700 hover:border-primary hover:bg-primary hover:text-white"
              >
                {isPartner ? (
                  <Download className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
                {t("partnerPerks.exportReportCta")}
              </Button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {dossier &&
              (dossier.applicationStatus === "PENDING" ||
                dossier.applicationStatus === "BLIND_REVIEW" ||
                dossier.applicationStatus === "REVIEWED" ||
                dossier.applicationStatus === "OVERDUE") && (
                <Button
                  onClick={() => void handleStatusChange("SHORTLISTED")}
                  disabled={acting || (dossier.isBlind && !dossier.unmasked && !review.complete)}
                  className="w-auto bg-[#2463EB] px-5 text-white hover:bg-[#0F3EA3]"
                >
                  {acting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )}
                  {t("microTask.cta.shortlistAndUnmask")}
                </Button>
              )}

            {dossier && dossier.applicationStatus === "SHORTLISTED" && (
              <Button
                onClick={() => void handleStatusChange("ACCEPTED")}
                disabled={acting || (dossier.isBlind && !dossier.unmasked && !review.complete)}
                className="w-auto bg-emerald-600 px-5 text-white hover:bg-emerald-700"
              >
                {acting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )}
                {t("microTask.cta.acceptCandidate")}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
