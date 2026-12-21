import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, Ban, CheckCircle2, ChevronDown, ChevronUp, Clock, Download, EyeOff, FileText, Flag, Loader2, RotateCcw, Search, Shield } from "lucide-react";
import { formatFileSize, resolveSocialMediaUrl, type NetworkReport } from "@/api/network";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyStateMessage } from "@/components/ui/empty-state-icon";
import { CollapsibleCardHeader } from "@/components/ui/collapsible-card-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/formatters";
import { useNetwork, useNetworkAction } from "./hooks";

export function Moderation({ variant = "moderator" }: { variant?: "admin" | "moderator" }) {
  const { id, api, enabled, loading, failed } = useNetwork();
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState("ALL");
  const [kind, setKind] = useState("ALL");
  const [date, setDate] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isOpen, setIsOpen] = useState(true);
  const [selected, setSelected] = useState<NetworkReport | null>(null);
  const [showPost, setShowPost] = useState(false);
  const [revealedImages, setRevealedImages] = useState<Set<string>>(new Set());
  const dialogTitleRef = useRef<HTMLHeadingElement>(null);
  const action = useNetworkAction();
  const stats = useQuery({
    queryKey: ["network", id, "reportStats"],
    queryFn: api.reportStats,
    enabled,
  });
  const pages = useQuery({
    queryKey: ["network", id, "reports", status, kind, date, search, sort, direction, page, pageSize],
    queryFn: () => api.searchReports({ status: status === "ALL" ? undefined : status, kind: kind === "ALL" ? undefined : kind, date: date || undefined, search: search.trim() || undefined, sort, direction, page: page - 1, size: pageSize }),
    enabled,
  });
  const content = useQuery({
    queryKey: ["network", id, "reportedContent", selected?.id],
    queryFn: () => api.reportedContent(selected!.id),
    enabled: enabled && Boolean(selected && (selected.kind === "MESSAGE" || (selected.kind === "POST" && showPost))),
  });
  const pageCount = Math.max(1, Math.ceil((pages.data?.total ?? 0) / pageSize));
  const safePage = Math.min(page, pageCount);
  const items = pages.data?.items || [];

  useEffect(() => {
    if (pages.data && page !== safePage) setPage(safePage);
  }, [page, safePage, pages.data]);
  useEffect(() => {
    if (window.location.hash === "#community-reports") {
      document.getElementById("community-reports")?.scrollIntoView();
    }
  }, [loading, enabled]);

  const chooseStatus = (next: string) => {
    setStatus(next);
    setPage(1);
    setIsOpen(true);
    document.getElementById("community-report-table")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const changeSort = (next: string) => {
    setDirection(sort === next && direction === "asc" ? "desc" : "asc");
    setSort(next);
    setPage(1);
  };
  const sortHeading = (key: string, label: string) => {
    const Icon = sort !== key ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
    return <button type="button" className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-primary" onClick={() => changeSort(key)}>{label}<Icon className={`h-4 w-4 ${sort === key ? "text-primary" : ""}`} aria-hidden="true" /></button>;
  };
  const resetFilters = () => { setStatus("ALL"); setKind("ALL"); setDate(""); setSearch(""); setPage(1); };
  const review = (report: NetworkReport, hide: boolean) => {
    action.mutate(() => api.review(report.id, hide), { onSuccess: () => { setSelected(null); setShowPost(false); setRevealedImages(new Set()); } });
  };

  if (loading) return <p role="status">{t("network.loading")}</p>;
  if (failed || !enabled) return <p role="status" className="text-sm text-muted-foreground">{t(failed ? "network.error" : "network.unavailable")}</p>;

  const totalReviewed = stats.data ? stats.data.hidden + stats.data.dismissed : undefined;
  const cards = [
    { label: t("network.moderationStats.total"), count: stats.data ? stats.data.pending + stats.data.hidden + stats.data.dismissed : undefined, icon: Flag, color: "text-primary", value: "ALL" },
    { label: t("network.moderationStats.pending"), count: stats.data?.pending, icon: Clock, color: "text-amber-600", value: "PENDING" },
    { label: t("network.moderationStats.reviewed"), count: totalReviewed, icon: CheckCircle2, color: "text-emerald-600", value: "REVIEWED" },
  ];

  return (
    <section id="community-reports" className="scroll-mt-20 space-y-4">
      {variant === "moderator" && <>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{t("network.moderationStats.title")}</h2>
      {stats.isError && <p role="alert" className="text-sm text-destructive">{t("network.error")} <Button type="button" variant="link" onClick={() => void stats.refetch()}>{t("common.refresh")}</Button></p>}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 md:gap-4">
        {cards.map(({ label, count, icon: Icon, color, value }) => (
          <button key={label} type="button" onClick={() => chooseStatus(value)} className="rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <Card className="h-full border-slate-100 shadow-sm transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{label}</CardTitle>
                <Icon className={`h-5 w-5 ${color}`} aria-hidden="true" />
              </CardHeader>
              <CardContent><span className="text-3xl font-bold">{count ?? "–"}</span></CardContent>
            </Card>
          </button>
        ))}
      </div>
      </>}

      <Card id="community-report-table" className="scroll-mt-20 border-slate-100 shadow-sm">
        {variant === "admin" ? (
        <CollapsibleCardHeader open={isOpen} onToggle={() => setIsOpen((current) => !current)}><CardTitle>{t("network.reports")}</CardTitle></CollapsibleCardHeader>
        ) : (
        <CardHeader role="button" tabIndex={0} aria-expanded={isOpen} aria-controls="community-report-content" aria-label={t(isOpen ? "common.collapse" : "common.expand", { defaultValue: t(isOpen ? "moderator.collapse" : "moderator.expand") })} className="flex cursor-pointer flex-row items-center justify-between space-y-0 pb-4 transition hover:bg-slate-50" onClick={() => setIsOpen((current) => !current)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setIsOpen((current) => !current); } }}>
          <CardTitle className="flex items-center gap-2 text-lg font-bold"><Flag className="h-5 w-5 text-primary" />{t("network.reports")}</CardTitle>
          <span className="flex h-9 w-9 items-center justify-center text-slate-600" aria-hidden="true">
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </CardHeader>
        )}
        <div hidden={!isOpen}><CardContent id="community-report-content" className="space-y-4">
          <div className={`grid gap-3 md:grid-cols-2 ${variant === "admin" ? "xl:grid-cols-[minmax(220px,1fr)_180px_180px_160px_auto]" : "xl:grid-cols-[minmax(220px,1fr)_180px_180px_190px_auto]"}`}>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("network.moderationStats.search")} aria-label={t("network.moderationStats.search")} className="pl-9" /></div>
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}><SelectTrigger aria-label={t("common.status")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">{t("network.moderationStats.allStatuses")}</SelectItem><SelectItem value="PENDING">{t("network.pendingReports")}</SelectItem><SelectItem value="REVIEWED">{t("network.moderationStats.reviewedFilter")}</SelectItem><SelectItem value="HIDDEN">{t("network.decisions.HIDDEN")}</SelectItem><SelectItem value="DISMISSED">{t("network.decisions.DISMISSED")}</SelectItem></SelectContent></Select>
            <Select value={kind} onValueChange={(value) => { setKind(value); setPage(1); }}><SelectTrigger aria-label={t("network.moderationStats.kind")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">{t("network.moderationStats.allKinds")}</SelectItem>{["POST", "COMMENT", "MESSAGE"].map((value) => <SelectItem key={value} value={value}>{t(`network.kinds.${value}`)}</SelectItem>)}</SelectContent></Select>
            <Input type="date" value={date} className={variant === "admin" ? "h-10 bg-white text-foreground accent-[#2563eb]" : undefined} aria-label={t("network.moderationStats.reportDate")} onChange={(e) => { setDate(e.target.value); setPage(1); }} />
            <Button type="button" onClick={resetFilters} disabled={status === "ALL" && kind === "ALL" && !date && !search}><RotateCcw className="h-4 w-4" />{t("network.moderationStats.reset")}</Button>
          </div>
          {pages.isError ? <p role="alert" className="text-sm text-destructive">{t("network.error")} <Button type="button" variant="link" onClick={() => void pages.refetch()}>{t("common.refresh")}</Button></p>
            : pages.isLoading ? <div className="flex justify-center py-10" role="status"><Loader2 className="h-6 w-6 animate-spin text-primary" /><span className="sr-only">{t("network.loading")}</span></div>
            : items.length === 0 ? <EmptyStateMessage className="rounded-xl border border-dashed p-6">{t("network.empty")}</EmptyStateMessage>
            : (
              <div className="overflow-hidden rounded-xl border border-slate-100">
                <Table>
                  <TableHeader><TableRow>
                    <TableHead aria-sort={sort === "id" ? (direction === "asc" ? "ascending" : "descending") : "none"}>{sortHeading("id", t("network.moderationStats.reportId"))}</TableHead>
                    <TableHead aria-sort={sort === "kind" ? (direction === "asc" ? "ascending" : "descending") : "none"}>{sortHeading("kind", t("network.moderationStats.kind"))}</TableHead>
                    <TableHead aria-sort={sort === "reason" ? (direction === "asc" ? "ascending" : "descending") : "none"}>{sortHeading("reason", t("network.reason"))}</TableHead>
                    <TableHead aria-sort={sort === "createdAt" ? (direction === "asc" ? "ascending" : "descending") : "none"}>{sortHeading("createdAt", t("network.moderationStats.reportDate"))}</TableHead>
                    <TableHead aria-sort={sort === "status" ? (direction === "asc" ? "ascending" : "descending") : "none"}>{sortHeading("status", t("common.status"))}</TableHead>
                    <TableHead className="text-center">{t("common.actions")}</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>{items.map((report) => (
                    <TableRow key={report.id}>
                      <TableCell className="font-medium">#{report.id}</TableCell>
                      <TableCell><Badge variant="outline">{t(`network.kinds.${report.kind}`)} #{report.targetId}</Badge></TableCell>
                      <TableCell className="max-w-[260px] truncate" title={report.reason}>{report.reason}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatDateTime(report.createdAt, i18n.resolvedLanguage)}</TableCell>
                      <TableCell><Badge variant="outline" className={report.decision === "HIDDEN" ? "border-red-200 bg-red-50 text-red-700" : report.decision === "DISMISSED" ? "border-blue-200 bg-blue-50 text-blue-700" : "border-amber-200 bg-amber-50 text-amber-700"}>{report.decision ? t(`network.decisions.${report.decision}`) : t("network.pendingReports")}</Badge></TableCell>
                      <TableCell><div className="flex justify-center gap-2">
                        <ActionIconButton icon={FileText} label={t("common.details")} variantStyle="view" onClick={() => setSelected(report)} />
                        {!report.decision && <><ActionIconButton icon={EyeOff} label={t("network.moderationStats.hideAction")} variantStyle="delete" disabled={action.isPending} onClick={() => review(report, true)} /><ActionIconButton icon={Ban} label={t("network.moderationStats.dismissAction")} variantStyle="hide" disabled={action.isPending} onClick={() => review(report, false)} /></>}
                      </div></TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              </div>
            )}
          <PaginationControls page={safePage} totalPages={pageCount} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={setPageSize} />
        </CardContent></div>
      </Card>
      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) { setSelected(null); setShowPost(false); setRevealedImages(new Set()); } }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto" onOpenAutoFocus={(event) => { event.preventDefault(); dialogTitleRef.current?.focus(); }}>
          <DialogHeader><DialogTitle ref={dialogTitleRef} tabIndex={-1} className="outline-none">{t("network.moderationStats.detailTitle", { id: selected?.id })}</DialogTitle><DialogDescription>{selected && t(`network.kinds.${selected.kind}`)} #{selected?.targetId}</DialogDescription></DialogHeader>
          {selected && <div className="space-y-4">
            {selected.kind === "MESSAGE" && <p className="flex items-center gap-2 rounded-lg bg-primary/5 p-3 text-sm"><Shield className="h-4 w-4 shrink-0 text-primary" />{t("network.privateReportNotice")}</p>}
            <blockquote className="whitespace-pre-wrap break-words rounded-lg bg-secondary p-4 text-sm">{selected.body || t("network.unavailable")}</blockquote>
            {selected.kind === "POST" && <Button type="button" variant="outline" className="w-full" onClick={() => setShowPost((value) => !value)}><FileText className="h-4 w-4" />{t(showPost ? "network.moderationStats.closePost" : "network.moderationStats.viewPost")}</Button>}
            {(selected.kind === "MESSAGE" || (selected.kind === "POST" && showPost)) && <>
              {content.isLoading && <p role="status" className="text-sm text-muted-foreground">{t("network.loading")}</p>}
              {content.isError && <p role="alert" className="text-sm text-destructive">{t("network.unavailable")} <Button type="button" variant="link" onClick={() => void content.refetch()}>{t("common.refresh")}</Button></p>}
              {content.data && (selected.kind === "POST" || content.data.attachments.length > 0) && <div className="space-y-3 rounded-xl border p-4">
                {selected.kind === "POST" && <><div><p className="font-semibold">{content.data.author}</p><p className="text-xs text-muted-foreground">{formatDateTime(content.data.createdAt, i18n.resolvedLanguage)}</p></div><p className="whitespace-pre-wrap break-words text-sm">{content.data.body}</p>{!content.data.hidden && content.data.visibility === "PUBLIC" && <Link to={`/feed?post=${selected.targetId}`} className="inline-flex text-sm font-medium text-primary hover:underline">{t("network.moderationStats.openPost")}</Link>}</>}
                {content.data.attachments.map((attachment) => {
                  const url = resolveSocialMediaUrl(attachment.url);
                  if (!/^(https?:\/\/|\/)/i.test(url)) return null;
                  const isImage = attachment.kind === "IMAGE" || attachment.contentType?.toLowerCase().startsWith("image/") || /\.(gif|png|jpe?g|webp)$/i.test(attachment.fileName);
                  if (isImage) return revealedImages.has(attachment.url)
                    ? <a key={attachment.url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={attachment.fileName} loading="lazy" className="max-h-80 max-w-full rounded-lg border object-contain" /></a>
                    : <button key={attachment.url} type="button" onClick={() => setRevealedImages((current) => new Set(current).add(attachment.url))} className="relative block max-w-full overflow-hidden rounded-lg border bg-slate-100 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={t("network.moderationStats.revealImage", { name: attachment.fileName })}>
                      <img src={url} alt="" loading="lazy" className="max-h-80 max-w-full scale-110 object-contain blur-xl" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/40 px-4 text-center text-sm font-medium">{t("network.moderationStats.showImage")}</span>
                    </button>;
                  if (attachment.kind === "VIDEO") return <video key={attachment.url} src={url} controls preload="metadata" className="max-h-80 w-full rounded-lg" />;
                  return <a key={attachment.url} href={url} target="_blank" rel="noreferrer" download={attachment.fileName} className="flex items-center gap-3 rounded-lg border p-3 text-sm hover:border-primary hover:text-primary"><FileText className="h-5 w-5 shrink-0 text-primary" /><span className="min-w-0 flex-1 break-all">{attachment.fileName} <span className="text-muted-foreground">({formatFileSize(attachment.sizeBytes)})</span></span><Download className="h-4 w-4 shrink-0" /></a>;
                })}
              </div>}
            </>}
            <p className="break-words text-sm"><strong>{t("network.reason")}</strong> · {selected.reason}</p>
            {selected.decision && <p className="text-sm text-muted-foreground">{t(`network.decisions.${selected.decision}`)} · {t("network.reviewer", { id: selected.reviewedBy })} · {formatDateTime(selected.reviewedAt, i18n.resolvedLanguage)}</p>}
          </div>}
          {selected && !selected.decision && <DialogFooter><Button type="button" variant="outline" disabled={action.isPending} onClick={() => review(selected, false)}>{t("network.dismiss")}</Button><Button type="button" variant="destructive" disabled={action.isPending} onClick={() => review(selected, true)}>{t("network.hide")}</Button></DialogFooter>}
        </DialogContent>
      </Dialog>
    </section>
  );
}
