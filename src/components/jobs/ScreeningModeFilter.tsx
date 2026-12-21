import { useTranslation } from "react-i18next";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { BlindScreeningMode } from "@/api/blindPassport";

export type ScreeningModeFilterValue = "ALL" | Exclude<BlindScreeningMode, "STANDARD_CV">;

export function ScreeningModeFilter({ value, onChange }: { value: ScreeningModeFilterValue; onChange: (value: ScreeningModeFilterValue) => void }) {
  const { t } = useTranslation();
  return (
    <Select value={value} onValueChange={(next) => onChange(next as ScreeningModeFilterValue)}>
      <SelectTrigger className="h-10 w-full bg-white sm:w-44" aria-label={t("blindMode.moderator.filterAll")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="ALL">{t("blindMode.moderator.filterAll")}</SelectItem>
        <SelectItem value="BLIND_CV_WITH_VIVA">{t("hiringStudio.modes.BLIND_CV_WITH_VIVA.title")}</SelectItem>
        <SelectItem value="BLIND_CV_ONLY">{t("hiringStudio.modes.BLIND_CV_ONLY.title")}</SelectItem>
        <SelectItem value="MICRO_TASK">{t("hiringStudio.modes.MICRO_TASK.title")}</SelectItem>
      </SelectContent>
    </Select>
  );
}
