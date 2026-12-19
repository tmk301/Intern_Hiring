import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ban, CheckCircle2, Clock, EyeOff, FileText, Flag, Loader2, Shield } from "lucide-react";
import type { NetworkReport } from "@/api/network";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/formatters";
import { useNetwork, useNetworkAction } from "./hooks";

const REPORT_PAGE_SIZE = 25;

export function Moderation() {
  const { id, api, enabled, loading, failed } = useNetwork();
  const { t, i18n } = useTranslation();
  const [reviewed, setReviewed] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<NetworkReport | null>(null);
  const action = useNetworkAction();
  const stats = useQuery({
    queryKey: ["network", id, "reportStats"],
    queryFn: api.reportStats,
    enabled,
  });
  const pages = useInfiniteQuery({
    queryKey: ["network", id, "reports", reviewed],
    queryFn: ({ pageParam }) => api.reports(reviewed, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.length === REPORT_PAGE_SIZE ? last[last.length - 1].id : undefined,
    enabled,
  });
  const pageCount = stats.data
    ? Math.max(1, Math.ceil((reviewed ? stats.data.hidden + stats.data.dismissed : stats.data.pending) / REPORT_PAGE_SIZE))
    : 1;
  const safePage = Math.min(page, pageCount);
  const items = pages.data?.pages[safePage - 1] || [];
  const waitingForPage = safePage > (pages.data?.pages.length || 0) && pages.hasNextPage;
  const { fetchNextPage, isFetching, isError, isFetchNextPageError } = pages;

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);
  useEffect(() => {
    if (enabled && waitingForPage && !isFetching && !isError && !isFetchNextPageError) void fetchNextPage();
  }, [enabled, waitingForPage, isFetching, isError, isFetchNextPageError, fetchNextPage]);
  useEffect(() => {
    if (window.location.hash === "#community-reports") {
      document.getElementById("community-reports")?.scrollIntoView();
    }
  }, [loading, enabled]);

  const chooseStatus = (next: boolean) => {
    setReviewed(next);
    setPage(1);
    document.getElementById("community-report-table")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const review = (report: NetworkReport, hide: boolean) => {
    action.mutate(() => api.review(report.id, hide), { onSuccess: () => setSelected(null) });
  };

  if (loading) return <p role="status">{t("network.loading")}</p>;
  if (failed || !enabled) return <p role="status" className="text-sm text-muted-foreground">{t(failed ? "network.error" : "network.unavailable")}</p>;

  const totalReviewed = stats.data ? stats.data.hidden + stats.data.dismissed : undefined;
  const cards = [
    { label: t("network.moderationStats.pending"), count: stats.data?.pending, icon: Clock, color: "text-amber-600", value: false },
    { label: t("network.moderationStats.reviewed"), count: totalReviewed, icon: CheckCircle2, color: "text-emerald-600", value: true },
    { label: t("network.moderationStats.total"), count: stats.data ? stats.data.pending + stats.data.hidden + stats.data.dismissed : undefined, icon: Flag, color: "text-primary", value: null },
  ];

  return (
    <section id="community-reports" className="scroll-mt-20 space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{t("network.moderationStats.title")}</h2>
      {stats.isError && <p role="alert" className="text-sm text-destructive">{t("network.error")} <Button type="button" variant="link" onClick={() => void stats.refetch()}>{t("common.refresh")}</Button></p>}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 md:gap-4">
        {cards.map(({ label, count, icon: Icon, color, value }) => (
          <button key={label} type="button" disabled={value === null} onClick={() => { if (value !== null) chooseStatus(value); }} className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Card className={`h-full border-slate-100 shadow-sm ${value !== null ? "transition-shadow hover:shadow-md" : ""}`}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{label}</CardTitle>
                <Icon className={`h-5 w-5 ${color}`} aria-hidden="true" />
              </CardHeader>
              <CardContent><span className="text-3xl font-bold">{count ?? "–"}</span></CardContent>
            </Card>
          </button>
        ))}
      </div>

      <Card id="community-report-table" className="scroll-mt-20 border-slate-100 shadow-sm">
        <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Flag className="h-5 w-5 text-primary" />{t("network.reports")}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[false, true].map((done) => (
              <Button key={String(done)} type="button" variant={done === reviewed ? "default" : "outline"} size="sm" aria-pressed={done === reviewed} onClick={() => { setReviewed(done); setPage(1); }}>
                {t(done ? "network.reviewHistory" : "network.pendingReports")}
              </Button>
            ))}
          </div>
          {pages.isError || pages.isFetchNextPageError ? <p role="alert" className="text-sm text-destructive">{t("network.error")} <Button type="button" variant="link" onClick={() => void (pages.isFetchNextPageError ? pages.fetchNextPage() : pages.refetch())}>{t("common.refresh")}</Button></p>
            : pages.isLoading || waitingForPage ? <div className="flex justify-center py-10" role="status"><Loader2 className="h-6 w-6 animate-spin text-primary" /><span className="sr-only">{t("network.loading")}</span></div>
            : items.length === 0 ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t("network.empty")}</p>
            : (
              <div className="overflow-hidden rounded-xl border border-slate-100">
                <Table>
                  <TableHeader className="bg-slate-50"><TableRow>
                    <TableHead>{t("network.moderationStats.reportId")}</TableHead>
                    <TableHead>{t("network.moderationStats.kind")}</TableHead>
                    <TableHead>{t("network.reason")}</TableHead>
                    <TableHead>{t("common.status")}</TableHead>
                    <TableHead className="text-center">{t("common.actions")}</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>{items.map((report) => (
                    <TableRow key={report.id}>
                      <TableCell className="font-medium">#{report.id}</TableCell>
                      <TableCell><Badge variant="outline">{t(`network.kinds.${report.kind}`)} #{report.targetId}</Badge></TableCell>
                      <TableCell className="max-w-[260px] truncate" title={report.reason}>{report.reason}</TableCell>
                      <TableCell><Badge variant="outline" className={report.decision === "HIDDEN" ? "border-red-200 bg-red-50 text-red-700" : report.decision === "DISMISSED" ? "border-slate-200 bg-slate-50 text-slate-700" : "border-amber-200 bg-amber-50 text-amber-700"}>{report.decision ? t(`network.decisions.${report.decision}`) : t("network.pendingReports")}</Badge></TableCell>
                      <TableCell><div className="flex justify-center gap-2">
                        <ActionIconButton icon={FileText} label={t("common.details")} variantStyle="view" onClick={() => setSelected(report)} />
                        {!report.decision && <><ActionIconButton icon={EyeOff} label={t("network.hide")} variantStyle="delete" disabled={action.isPending} onClick={() => review(report, true)} /><ActionIconButton icon={Ban} label={t("network.dismiss")} variantStyle="hide" disabled={action.isPending} onClick={() => review(report, false)} /></>}
                      </div></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </div>
            )}
          <PaginationControls page={safePage} totalPages={pageCount} onPageChange={setPage} />
        </CardContent>
      </Card>
      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{t("network.moderationStats.detailTitle", { id: selected?.id })}</DialogTitle><DialogDescription>{selected && t(`network.kinds.${selected.kind}`)} #{selected?.targetId}</DialogDescription></DialogHeader>
          {selected && <div className="space-y-4">
            {selected.kind === "MESSAGE" && <p className="flex items-center gap-2 rounded-lg bg-primary/5 p-3 text-sm"><Shield className="h-4 w-4 shrink-0 text-primary" />{t("network.privateReportNotice")}</p>}
            <blockquote className="whitespace-pre-wrap break-words rounded-lg bg-secondary p-4 text-sm">{selected.body || t("network.unavailable")}</blockquote>
            <p className="break-words text-sm"><strong>{t("network.reason")}</strong> · {selected.reason}</p>
            {selected.decision && <p className="text-sm text-muted-foreground">{t(`network.decisions.${selected.decision}`)} · {t("network.reviewer", { id: selected.reviewedBy })} · {formatDateTime(selected.reviewedAt, i18n.resolvedLanguage)}</p>}
          </div>}
          {selected && !selected.decision && <DialogFooter><Button type="button" variant="outline" disabled={action.isPending} onClick={() => review(selected, false)}>{t("network.dismiss")}</Button><Button type="button" variant="destructive" disabled={action.isPending} onClick={() => review(selected, true)}>{t("network.hide")}</Button></DialogFooter>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
