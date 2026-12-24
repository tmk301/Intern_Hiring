import React from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck, Sparkles, FileCheck2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { BlindScreeningMode } from "@/lib/api";

type BlindModeBadgeProps = {
  durationMinutes?: number | null;
  screeningMode?: BlindScreeningMode | null;
  variant?: "compact" | "onDark";
  className?: string;
};

export const BlindModeBadge: React.FC<BlindModeBadgeProps> = ({
  durationMinutes,
  screeningMode,
  variant = "compact",
  className,
}) => {
  const { t } = useTranslation();

  let label: string;
  let Icon = ShieldCheck;
  if (screeningMode === "BLIND_CV_WITH_VIVA") {
    label = t("blindMode.badge.blindCvWithViva");
    Icon = Sparkles;
  } else if (screeningMode === "BLIND_CV_ONLY") {
    label = t("blindMode.badge.blindCvOnly");
    Icon = FileCheck2;
  } else if (screeningMode === "MICRO_TASK") {
    label = t("hiringStudio.modes.MICRO_TASK.title");
  } else if (typeof durationMinutes === "number" && durationMinutes > 0) {
    label = t("blindMode.badge.withDuration", { minutes: durationMinutes });
  } else {
    label = t("blindMode.badge.label");
  }

  const badgeStyle =
    variant === "onDark"
      ? "border-white/40 bg-white text-primary-dark shadow-sm"
      : "border-[#2463EB]/30 bg-[#2463EB]/10 text-primary-dark";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant="outline"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
            badgeStyle,
            className,
          )}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-xs">
        {t("blindMode.badge.zeroLeakTooltip")}
      </TooltipContent>
    </Tooltip>
  );
};

export default BlindModeBadge;
