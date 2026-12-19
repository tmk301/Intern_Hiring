import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  configApi,
  DEFAULT_REJECTION_REASON_CODES,
  type CandidateApplication,
  type CategoryOption,
} from "@/lib/api";

const MAX_REJECTION_TAGS = 10;
const MAX_REJECTION_NOTE_LENGTH = 1000;

type ReasonItem = {
  value: string;
  label: string;
};

type RejectionFeedbackDialogProps = {
  open: boolean;
  application: CandidateApplication | null;
  submitting?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (payload: { rejectionTags: string[]; rejectionNote: string | null }) => Promise<void> | void;
};

export const RejectionFeedbackDialog: React.FC<RejectionFeedbackDialogProps> = ({
  open,
  application,
  submitting = false,
  onOpenChange,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [options, setOptions] = useState<ReasonItem[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [rejectionNote, setRejectionNote] = useState("");
  const [validationError, setValidationError] = useState<"required" | "max" | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedTags([]);
    setRejectionNote("");
    setValidationError(null);
  }, [open, application?.id]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingOptions(true);

    const buildFallback = (): ReasonItem[] =>
      DEFAULT_REJECTION_REASON_CODES.map((code) => ({
        value: code,
        label: t(`sla.rejectionTags.${code}`, { defaultValue: code }),
      }));

    configApi
      .listCategoryOptions("REJECTION_REASONS", false)
      .then((rows: CategoryOption[]) => {
        if (!active) return;
        const activeRows = (rows ?? [])
          .filter((item) => item.active !== false && item.value?.trim())
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

        if (activeRows.length === 0) {
          setOptions(buildFallback());
          return;
        }

        setOptions(
          activeRows.map((item) => ({
            value: item.value,
            label: t(`sla.rejectionTags.${item.value}`, {
              defaultValue: item.label || item.value,
            }),
          })),
        );
      })
      .catch(() => {
        if (!active) return;
        toast.warning(t("sla.rejectionDialog.loadTagsError"));
        setOptions(buildFallback());
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, [open, t]);

  const toggleTag = (code: string) => {
    setValidationError(null);
    setSelectedTags((prev) => {
      if (prev.includes(code)) {
        return prev.filter((item) => item !== code);
      }
      if (prev.length >= MAX_REJECTION_TAGS) {
        setValidationError("max");
        return prev;
      }
      return [...prev, code];
    });
  };

  const handleSubmit = async () => {
    if (selectedTags.length === 0) {
      setValidationError("required");
      return;
    }
    if (selectedTags.length > MAX_REJECTION_TAGS) {
      setValidationError("max");
      return;
    }

    const trimmedNote = rejectionNote.trim();
    await onConfirm({
      rejectionTags: selectedTags,
      rejectionNote: trimmedNote ? trimmedNote : null,
    });
  };

  const isMaskedBlind = Boolean(application?.isBlind && !application?.applicantEmail);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[88dvh] max-w-xl overflow-y-auto" onOpenAutoFocus={(event) => { event.preventDefault(); titleRef.current?.focus(); }}>
        <DialogHeader className="pr-8">
          <DialogTitle ref={titleRef} tabIndex={-1} className="flex items-center gap-2 text-slate-900 outline-none">
            <XCircle className="h-5 w-5 text-red-600" aria-hidden="true" />
            {t("sla.rejectionDialog.title")}
          </DialogTitle>
          <DialogDescription>
            {isMaskedBlind
              ? t("sla.rejectionDialog.blindDescription", {
                  code: application?.anonymousCode || "-",
                  jobTitle: application?.jobTitle || "-",
                })
              : t("sla.rejectionDialog.description", {
                  applicant:
                    application?.applicantName ||
                    application?.applicantEmail ||
                    t("recruiter.applications.applicant"),
                  jobTitle: application?.jobTitle || "-",
                })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-sm font-semibold text-slate-900">
                {t("sla.rejectionDialog.tagsLabel")} *
              </Label>
              <span className="text-xs font-medium text-slate-600">
                {t("sla.rejectionDialog.tagsCounter", {
                  count: selectedTags.length,
                  max: MAX_REJECTION_TAGS,
                })}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{t("sla.rejectionDialog.tagsHelper")}</p>

            {loadingOptions ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-[#2463EB]" />
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 pt-1">
                {options.map((option) => {
                  const selected = selectedTags.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      disabled={submitting}
                      aria-pressed={selected}
                      onClick={() => toggleTag(option.value)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2463EB] focus-visible:ring-offset-2 ${
                        selected
                          ? "border-[#2463EB] bg-[#2463EB] text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-primary hover:bg-primary hover:text-white"
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {validationError && (
              <p className="text-xs font-medium text-red-600" role="alert">
                {t(validationError === "max" ? "sla.rejectionDialog.tagsMaxError" : "sla.rejectionDialog.tagsRequiredError", { max: MAX_REJECTION_TAGS })}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="rejection-feedback-note" className="text-sm font-semibold text-slate-900">
                {t("sla.rejectionDialog.noteLabel")}
              </Label>
              <span className="text-xs text-muted-foreground">
                {t("sla.rejectionDialog.noteCounter", {
                  count: rejectionNote.length,
                  max: MAX_REJECTION_NOTE_LENGTH,
                })}
              </span>
            </div>
            <Textarea
              id="rejection-feedback-note"
              value={rejectionNote}
              disabled={submitting}
              maxLength={MAX_REJECTION_NOTE_LENGTH}
              onChange={(event) => setRejectionNote(event.target.value)}
              placeholder={t("sla.rejectionDialog.notePlaceholder")}
              className="min-h-24 bg-white"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            className="hover:border-red-600 hover:bg-red-600 hover:text-white"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={submitting || selectedTags.length === 0}
            onClick={handleSubmit}
          >
            {submitting ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                {t("sla.rejectionDialog.submitting")}
              </>
            ) : (
              <>
                <XCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {t("sla.rejectionDialog.submitButton")}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
