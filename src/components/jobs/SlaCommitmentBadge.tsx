import { Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";

type SlaCommitmentBadgeProps = {
  days: number;
  labelKey?: "sla.badge.commitment" | "hiringStudio.slaSliderValue" | "blindMode.moderator.slaCommitment";
};

export const SlaCommitmentBadge = ({ days, labelKey = "sla.badge.commitment" }: SlaCommitmentBadgeProps) => {
  const { t } = useTranslation();

  return (
    <Badge variant="outline" className="gap-1 border-amber-200 bg-amber-50 text-[11px] font-semibold text-amber-800">
      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
      {t(labelKey, { days })}
    </Badge>
  );
};
