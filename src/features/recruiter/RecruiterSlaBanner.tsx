import React from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, Clock, Hourglass, Inbox, ShieldAlert, ShieldCheck } from "lucide-react";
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
  const hasNoData = onTimeRate === null && !isBlocked && !hasAttention;

  const containerStyle = isBlocked
    ? "border-red-300 bg-red-50/90 text-red-950"
    : hasAttention
      ? "border-[#E7B008] bg-[#E7B008]/15 text-foreground"
      : hasNoData
        ? "border-blue-200 bg-blue-50/50 text-slate-900"
        : "border-emerald-200 bg-emerald-50/80 text-slate-900";

  const Icon = isBlocked ? ShieldAlert : hasAttention ? AlertTriangle : hasNoData ? Clock : ShieldCheck;
  const iconStyle = isBlocked
    ? "text-red-600"
    : hasAttention
      ? "text-foreground"
      : hasNoData ? "text-primary" : "text-emerald-600";

  return (
    <Card className={`border shadow-sm ${containerStyle}`}>
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isBlocked
                  ? "bg-red-100"
                  : hasAttention
                    ? "bg-[#E7B008]/30"
                    : hasNoData ? "bg-blue-100" : "bg-emerald-100"
              }`}
            >
              <Icon className={`h-5 w-5 ${iconStyle}`} aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold leading-snug">
                  {isBlocked
                    ? t("sla.recruiterBanner.blockedTitle")
                    : hasAttention
                      ? t("sla.recruiterBanner.warningTitle")
                      : hasNoData
                        ? t("sla.recruiterBanner.noDataTitle")
                        : t("sla.recruiterBanner.healthyTitle")}
                </h2>
                {onTimeRate !== null && (
                  <Badge
                    variant="outline"
                    className={getSlaRateBadgeClassName(onTimeRate, isBlocked)}
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                    {t("sla.badge.onTimeRate", { rate: Math.round(onTimeRate) })}
                  </Badge>
                )}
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
                    : hasNoData
                      ? t("sla.recruiterBanner.noDataDesc")
                      : t("sla.recruiterBanner.healthyDesc")}
              </p>
            </div>
          </div>

          <div className="w-full space-y-3 lg:w-auto lg:min-w-[26rem] lg:max-w-[31rem] lg:shrink-0">
            <dl className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white/90 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <Inbox className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  {t("sla.recruiterBanner.pendingLabel")}
                </dt>
                <dd className="mt-1 text-lg font-bold leading-none text-slate-900">{slaStatus.pendingCount}</dd>
              </div>
              <div className="rounded-xl border border-amber-200 bg-white/90 px-3 py-2.5">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <Hourglass className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  {t("sla.recruiterBanner.dueSoonLabel")}
                </dt>
                <dd className="mt-1 text-lg font-bold leading-none text-amber-700">{slaStatus.dueSoonCount}</dd>
              </div>
              <div className={`rounded-xl border bg-white/90 px-3 py-2.5 ${slaStatus.overdueCount > 0 ? "border-red-200" : "border-slate-200"}`}>
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <AlertTriangle className={`h-4 w-4 shrink-0 ${slaStatus.overdueCount > 0 ? "text-red-600" : "text-slate-500"}`} aria-hidden="true" />
                  {t("sla.recruiterBanner.overdueLabel")}
                </dt>
                <dd className={`mt-1 text-lg font-bold leading-none ${slaStatus.overdueCount > 0 ? "text-red-700" : "text-slate-900"}`}>
                  {slaStatus.overdueCount} <span className="text-sm font-medium text-slate-500">/ {slaStatus.slaBlockThreshold}</span>
                </dd>
              </div>
            </dl>
            {(slaStatus.overdueCount > 0 || slaStatus.dueSoonCount > 0) && (
              <Button
                type="button"
                size="sm"
                variant={isBlocked ? "destructive" : "outline"}
                className={
                  isBlocked
                    ? "h-8"
                    : "h-8 border-primary/30 bg-white text-primary hover:bg-primary hover:text-white"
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
