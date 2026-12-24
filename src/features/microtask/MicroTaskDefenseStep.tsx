import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Clock, Copy, FlaskConical, Loader2, MessageSquareQuote, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatCountdownSeconds } from "@/lib/formatters";
import { cn } from "@/lib/utils";

const MAX_DEFENSE_CHARS = 5000;

type MicroTaskDefenseStepProps = {
  anonymousCode: string;
  defenseQuestion: string;
  initialRemainingSeconds: number;
  isSubmitting: boolean;
  onSubmitDefense: (answer: string) => Promise<void>;
  testMode?: boolean;
};

export const MicroTaskDefenseStep: React.FC<MicroTaskDefenseStepProps> = ({
  anonymousCode,
  defenseQuestion,
  initialRemainingSeconds,
  isSubmitting,
  onSubmitDefense,
  testMode = false,
}) => {
  const { t } = useTranslation();
  const [answer, setAnswer] = useState("");
  const [pauseAutoSubmit, setPauseAutoSubmit] = useState(true);
  const totalSeconds = Math.max(1, initialRemainingSeconds);
  const [remainingSeconds, setRemainingSeconds] = useState(Math.max(0, initialRemainingSeconds));
  const [autoSubmitting, setAutoSubmitting] = useState(false);

  const answerRef = useRef(answer);
  const submittedRef = useRef(false);
  const targetEndMsRef = useRef(Date.now() + Math.max(0, initialRemainingSeconds) * 1000);

  useEffect(() => {
    answerRef.current = answer;
  }, [answer]);

  const triggerSubmit = useCallback(
    async (isAuto: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      if (isAuto) setAutoSubmitting(true);
      try {
        await onSubmitDefense(answerRef.current);
      } catch {
        submittedRef.current = false;
        setAutoSubmitting(false);
      }
    },
    [onSubmitDefense],
  );

  useEffect(() => {
    targetEndMsRef.current = Date.now() + Math.max(0, initialRemainingSeconds) * 1000;
    setRemainingSeconds(Math.max(0, initialRemainingSeconds));
    submittedRef.current = false;

    const intervalId = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((targetEndMsRef.current - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next <= 0 && !(testMode && pauseAutoSubmit)) {
        window.clearInterval(intervalId);
        void triggerSubmit(true);
      }
    }, 500);

    return () => window.clearInterval(intervalId);
  }, [initialRemainingSeconds, triggerSubmit, testMode, pauseAutoSubmit]);

  const handleCopyQuestion = async () => {
    try {
      await navigator.clipboard.writeText(defenseQuestion);
      toast.success(t("testMode.viva.copiedQuestionOnly"));
    } catch {
      toast.error(t("purchase.copyError"));
    }
  };

  const progressPercent = Math.min(100, Math.max(0, (remainingSeconds / totalSeconds) * 100));
  const isDanger = remainingSeconds <= 10;
  const isWarning = remainingSeconds > 10 && remainingSeconds <= 20;

  return (
    <Card className="mx-auto max-w-3xl border-slate-200 bg-white shadow-soft">
      <CardHeader className="space-y-3 border-b border-slate-100 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="outline" className="inline-flex items-center gap-1.5 border-[#2463EB]/30 bg-[#2463EB]/10 text-primary-dark">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{t("blindMode.badge.anonymousCode", { code: anonymousCode })}</span>
          </Badge>

          <div
            role="timer"
            aria-live="polite"
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-bold tabular-nums",
              isDanger
                ? "border-red-300 bg-red-50 text-red-700"
                : isWarning
                  ? "border-[#E7B008] bg-[#E7B008]/20 text-foreground"
                  : "border-primary/30 bg-primary/10 text-primary-dark",
            )}
          >
            <Clock className="h-4 w-4" />
            <span>{t("microTask.defense.timerLabel")}:</span>
            <span>{formatCountdownSeconds(remainingSeconds)}</span>
          </div>
        </div>

        <Progress value={progressPercent} className="h-2" />

        <div>
          <CardTitle className="text-xl font-bold text-slate-950">
            {t("microTask.defense.stepTitle")}
          </CardTitle>
          <CardDescription className="mt-1 text-sm text-slate-600">
            {t("microTask.defense.stepSubtitle")}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 p-6">
        {testMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-[#E7B008]/15 px-3.5 py-2.5 text-xs text-foreground">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t("testMode.badge")}
              </span>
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
              onClick={() => void handleCopyQuestion()}
              className="h-7 w-auto border-amber-400 bg-white px-2.5 text-xs text-foreground hover:bg-amber-50"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {t("testMode.viva.copyQuestionOnly")}
            </Button>
          </div>
        )}
        <div className="rounded-xl border border-[#2463EB]/25 bg-[#2463EB]/5 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary-dark">
            <MessageSquareQuote className="h-4 w-4" />
            <span>{t("microTask.defense.questionLabel")}</span>
          </div>
          <p className="text-base font-semibold leading-relaxed text-slate-950">{defenseQuestion}</p>
        </div>

        {autoSubmitting && (
          <div className="flex items-center gap-2 rounded-lg border border-[#E7B008] bg-[#E7B008]/20 px-4 py-2.5 text-sm font-medium text-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t("microTask.defense.timeExpiredAutoSubmit")}</span>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="defense-answer-input" className="text-sm font-semibold text-slate-900">
              {t("microTask.defense.answerLabel")}
            </Label>
            <span className="text-xs text-slate-500">
              {t("microTask.defense.charCounter", {
                count: answer.length,
                max: MAX_DEFENSE_CHARS,
              })}
            </span>
          </div>
          <Textarea
            id="defense-answer-input"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            maxLength={MAX_DEFENSE_CHARS}
            disabled={isSubmitting || autoSubmitting}
            placeholder={t("microTask.defense.answerPlaceholder")}
            className="min-h-[160px] resize-y text-sm leading-6"
            autoFocus
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            size="lg"
            disabled={isSubmitting || autoSubmitting}
            onClick={() => void triggerSubmit(false)}
            className="w-full gap-2 sm:w-auto"
          >
            {isSubmitting || autoSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>
              {isSubmitting || autoSubmitting
                ? t("microTask.defense.submitting")
                : t("microTask.defense.submitButton")}
            </span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default MicroTaskDefenseStep;
