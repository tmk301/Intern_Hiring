import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Clock, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CvItem } from "@/lib/api";
import { formatDateOnly } from "@/lib/formatters";

type ApplyJobDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cvList: CvItem[];
  selectedCvId: string;
  onSelectCv: (cvId: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  slaDays?: number | null;
};

export const ApplyJobDialog: React.FC<ApplyJobDialogProps> = ({
  open,
  onOpenChange,
  cvList,
  selectedCvId,
  onSelectCv,
  onSubmit,
  isSubmitting,
  slaDays,
}) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-[500px] overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("jobs.apply.dialogTitle")}</DialogTitle>
          <DialogDescription>{t("jobs.apply.dialogDescription")}</DialogDescription>
        </DialogHeader>

        {typeof slaDays === "number" && slaDays > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-xs text-slate-700">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{t("blindMode.jobDetail.slaPromise", { days: slaDays })}</span>
          </div>
        )}

        <div className="min-w-0 py-4">
          {cvList.length === 0 ? (
            <div className="rounded-lg border-2 border-dashed bg-slate-50 py-6 text-center">
              <FileText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium text-slate-900">{t("jobs.apply.noCv")}</p>
              <p className="mb-4 mt-1 text-sm text-muted-foreground">{t("jobs.apply.noCvDesc")}</p>
              <Button variant="outline" onClick={() => navigate("/profile")}>
                {t("jobs.apply.goToProfile")}
              </Button>
            </div>
          ) : (
            <div className="max-h-[300px] w-full min-w-0 space-y-3 overflow-x-hidden overflow-y-auto pr-2">
              {cvList.map((cv) => {
                const isSelected = selectedCvId === cv.id;
                return (
                  <button
                    type="button"
                    key={cv.id}
                    onClick={() => onSelectCv(cv.id)}
                    aria-pressed={isSelected}
                    className={`flex w-full min-w-0 max-w-full items-center gap-4 overflow-hidden rounded-xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-sm"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div
                      className={`shrink-0 rounded-lg p-2 ${
                        isSelected ? "bg-primary/10 text-primary" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <FileText className="h-6 w-6" />
                    </div>
                    <div className="min-w-0 flex-1 basis-0 overflow-hidden">
                      <p
                        title={cv.name}
                        className={`block max-w-full truncate text-sm font-semibold ${
                          isSelected ? "text-primary" : "text-slate-900"
                        }`}
                      >
                        {cv.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t("profile.cv_upload_time")}: {formatDateOnly(cv.uploadedAt, i18n.resolvedLanguage)}
                        {cv.isDefault && (
                          <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                            {t("jobs.apply.defaultBadge")}
                          </span>
                        )}
                      </p>
                    </div>
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        isSelected ? "border-primary" : "border-slate-300"
                      }`}
                    >
                      {isSelected && <div className="h-2.5 w-2.5 rounded-full bg-primary" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={onSubmit} disabled={!selectedCvId || isSubmitting || cvList.length === 0}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("jobs.apply.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ApplyJobDialog;
