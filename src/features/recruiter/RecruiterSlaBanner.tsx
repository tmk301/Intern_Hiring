import React from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { RecruiterSlaStatusResponse } from "@/lib/api";
import { getSlaRateBadgeClassName } from "@/lib/dashboardStyles";
import { formatResponseHours } from "@/lib/formatters";

type RecruiterSlaBannerProps = {
  slaStatus: RecruiterSlaStatusResponse | null;
  loading?: boolean;
  onViewOverdueJob: (jobId: number, jobTitle: string) => void;
  onViewAllOverdue: () => void;
};

export const RecruiterSlaBanner: React.FC<RecruiterSlaBannerProps> = ({
  slaStatus,
  loading = false,
  onViewOverdueJob,
  onViewAllOverdue,
}) => {
  const { t } = useTranslation();

  if (loading || !slaStatus) {
    return null;
  }

  const isBlocked = slaStatus.postingBlockedBySla;
  const hasAttention = !isBlocked && (slaStatus.overdueCount > 0 || slaStatus.dueSoonCount > 0);
  const metrics = slaStatus.slaMetrics;
  const onTimeRate = metrics?.onTimeRatePercent ?? null;
  const avgHours = metrics?.avgResponseHours ?? null;

  const containerStyle = isBlocked
    ? "border-red-300 bg-red-50/90 text-red-950"
    : hasAttention
      ? "border-[#E7B008] bg-[#E7B008]/15 text-[#252D37]"
      : "border-emerald-200 bg-emerald-50/80 text-slate-900";

  const Icon = isBlocked ? ShieldAlert : hasAttention ? AlertTriangle : ShieldCheck;
  const iconStyle = isBlocked
    ? "text-red-600"
    : hasAttention
      ? "text-[#252D37]"
      : "text-emerald-600";

  return (
    <Card className={`border shadow-sm ${containerStyle}`}>
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isBlocked
                  ? "bg-red-100"
                  : hasAttention
                    ? "bg-[#E7B008]/30"
                    : "bg-emerald-100"
              }`}
            >
              <Icon className={`h-5 w-5 ${iconStyle}`} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold leading-snug">
                  {isBlocked
                    ? t("sla.recruiterBanner.blockedTitle")
                    : hasAttention
                      ? t("sla.recruiterBanner.warningTitle")
                      : t("sla.recruiterBanner.healthyTitle")}
                </h2>
                <Badge
                  variant="outline"
                  className={getSlaRateBadgeClassName(onTimeRate, isBlocked)}
                >
                  <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  {onTimeRate !== null
                    ? t("sla.badge.onTimeRate", { rate: Math.round(onTimeRate) })
                    : t("sla.badge.noData")}
                </Badge>
                {avgHours !== null && (
                  <Badge
                    variant="outline"
                    className="whitespace-nowrap border-slate-300 bg-white text-slate-700"
                  >
                    <Clock className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {formatResponseHours(avgHours, t)}
                  </Badge>
                )}
              </div>
              <p className="text-sm leading-6 opacity-90">
                {isBlocked
                  ? t("sla.recruiterBanner.blockedDesc", {
                      overdue: slaStatus.overdueCount,
                      threshold: slaStatus.slaBlockThreshold,
                    })
                  : hasAttention
                    ? t("sla.recruiterBanner.warningDesc", {
                        dueSoon: slaStatus.dueSoonCount,
                        overdue: slaStatus.overdueCount,
                      })
                    : t("sla.recruiterBanner.healthyDesc")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
            <Badge
              variant="outline"
              className="whitespace-nowrap border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
            >
              {t("sla.recruiterBanner.pendingLabel")}: {slaStatus.pendingCount}
            </Badge>
            <Badge
              variant="outline"
              className="whitespace-nowrap border-[#E7B008] bg-[#E7B008]/20 px-2.5 py-1 text-xs font-semibold text-[#252D37]"
            >
              {t("sla.recruiterBanner.dueSoonLabel")}: {slaStatus.dueSoonCount}
            </Badge>
            <Badge
              variant="outline"
              className={`whitespace-nowrap px-2.5 py-1 text-xs font-semibold ${
                slaStatus.overdueCount > 0
                  ? "border-red-300 bg-red-100 text-red-800"
                  : "border-emerald-200 bg-white text-emerald-700"
              }`}
            >
              {t("sla.recruiterBanner.thresholdLabel", {
                count: slaStatus.overdueCount,
                threshold: slaStatus.slaBlockThreshold,
              })}
            </Badge>
            {(slaStatus.overdueCount > 0 || slaStatus.dueSoonCount > 0) && (
              <Button
                type="button"
                size="sm"
                variant={isBlocked ? "destructive" : "outline"}
                className={
                  isBlocked
                    ? "h-8"
                    : "h-8 border-[#252D37]/25 bg-white text-[#252D37] hover:bg-slate-50"
                }
                onClick={onViewAllOverdue}
              >
                {t("sla.recruiterBanner.viewAllOverdue")}
              </Button>
            )}
          </div>
        </div>

        {slaStatus.overdueJobs.length > 0 && (
          <div className="mt-4 border-t border-current/10 pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide opacity-80">
              {t("sla.recruiterBanner.overdueJobsTitle")}
            </p>
            <div className="flex flex-wrap gap-2">
              {slaStatus.overdueJobs.map((item) => (
                <Button
                  key={item.jobId}
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 border-red-300 bg-white text-xs font-medium text-red-800 hover:bg-red-100 hover:text-red-900"
                  onClick={() => onViewOverdueJob(item.jobId, item.jobTitle)}
                >
                  <AlertTriangle className="mr-1.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="max-w-[240px] truncate">
                    {t("sla.recruiterBanner.viewOverdueJob", {
                      title: item.jobTitle,
                      count: item.overdueApplicationCount,
                    })}
                  </span>
                </Button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
