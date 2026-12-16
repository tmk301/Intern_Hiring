import React from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { SlaMetrics } from "@/lib/api";
import { getSlaRateBadgeClassName } from "@/lib/dashboardStyles";
import { formatResponseHours } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type SlaReputationBadgeProps = {
  slaDays?: number | null;
  slaMetrics?: SlaMetrics | null;
  variant?: "compact" | "detailed" | "onDark";
  className?: string;
};

export const SlaReputationBadge: React.FC<SlaReputationBadgeProps> = ({
  slaDays,
  slaMetrics,
  variant = "compact",
  className,
}) => {
  const { t } = useTranslation();

  const resolvedSlaDays = slaDays ?? slaMetrics?.slaDays ?? null;
  const hasEvaluated = Boolean(slaMetrics && slaMetrics.totalEvaluated > 0);
  const isBlocked = Boolean(slaMetrics?.postingBlockedBySla);
  const avgResponseLabel = slaMetrics ? formatResponseHours(slaMetrics.avgResponseHours, t) : null;

  if (!resolvedSlaDays && !slaMetrics) {
    return null;
  }

  const commitmentPillClass =
    variant === "onDark"
      ? "border-white/30 bg-white/15 text-white"
      : "border-slate-200 bg-slate-50 text-slate-700";

  const ratePillClass =
    variant === "onDark"
      ? isBlocked
        ? "border-red-300 bg-red-50 text-red-800"
        : hasEvaluated && (slaMetrics?.onTimeRatePercent ?? 0) >= 90
          ? "border-emerald-200 bg-white text-emerald-800"
          : hasEvaluated && (slaMetrics?.onTimeRatePercent ?? 0) >= 70
            ? "border-[#E7B008] bg-[#F8CB44] text-[#252D37]"
            : hasEvaluated
              ? "border-red-200 bg-white text-red-700"
              : "border-white/30 bg-white/15 text-white"
      : getSlaRateBadgeClassName(
          hasEvaluated ? slaMetrics?.onTimeRatePercent ?? null : null,
          isBlocked,
        );

  const tooltipBody = slaMetrics
    ? isBlocked
      ? t("sla.companyCard.blockedNotice")
      : hasEvaluated
        ? `${t("sla.badge.evaluatedCount", {
            onTime: slaMetrics.onTimeCount,
            total: slaMetrics.totalEvaluated,
          })} • ${avgResponseLabel}`
        : t("sla.companyCard.noDataDesc")
    : null;

  const rateBadgeContent = slaMetrics ? (
    isBlocked ? (
      <Badge variant="outline" className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", ratePillClass)}>
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>{t("sla.badge.blocked")}</span>
      </Badge>
    ) : hasEvaluated && slaMetrics.onTimeRatePercent !== null ? (
      <Badge variant="outline" className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", ratePillClass)}>
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>{t("sla.badge.onTimeRate", { rate: slaMetrics.onTimeRatePercent })}</span>
        {variant === "detailed" && avgResponseLabel && (
          <span className="opacity-80">• {avgResponseLabel}</span>
        )}
      </Badge>
    ) : (
      <Badge variant="outline" className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", ratePillClass)}>
        <Clock className="h-3.5 w-3.5 shrink-0" />
        <span>{t("sla.badge.newEmployer")}</span>
      </Badge>
    )
  ) : null;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {resolvedSlaDays !== null && (
        <Badge
          variant="outline"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
            commitmentPillClass,
          )}
        >
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>{t("sla.badge.commitment", { days: resolvedSlaDays })}</span>
        </Badge>
      )}

      {rateBadgeContent && tooltipBody ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">{rateBadgeContent}</span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs text-xs">{tooltipBody}</TooltipContent>
        </Tooltip>
      ) : (
        rateBadgeContent
      )}
    </div>
  );
};

export default SlaReputationBadge;
