import React, { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { CollapsibleCardHeader } from "@/components/ui/collapsible-card-header";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyStateMessage } from "@/components/ui/empty-state-icon";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AuditAction, AuditLog, AuditTargetType } from "@/lib/api";
import { getAppLocale } from "@/lib/formatters";

const AUDIT_ACTIONS: AuditAction[] = [
  "USER_ROLE_UPDATED",
  "USER_RESTRICTION_UPDATED",
  "USER_DELETED",
  "ADMIN_JOB_CREATED",
  "ADMIN_JOB_UPDATED",
  "ADMIN_JOB_TRASHED",
  "ADMIN_JOB_RESTORED",
  "ADMIN_JOB_DELETED",
  "JOB_APPROVED",
  "JOB_REJECTED",
  "CATEGORY_CREATED",
  "CATEGORY_UPDATED",
  "CATEGORY_DELETED",
  "RECRUITER_APPLICATION_APPROVED",
  "RECRUITER_APPLICATION_REJECTED",
  "RECRUITER_FORM_FIELD_CREATED",
  "RECRUITER_FORM_FIELD_UPDATED",
  "RECRUITER_FORM_FIELD_DELETED",
  "SOCIAL_REPORT_HIDDEN",
  "SOCIAL_REPORT_DISMISSED",
];

const AUDIT_TARGET_TYPES: AuditTargetType[] = [
  "USER",
  "JOB",
  "CATEGORY_OPTION",
  "RECRUITER_APPLICATION",
  "RECRUITER_FORM_FIELD",
  "SOCIAL_REPORT",
];

type AdminAuditLogsPanelProps = {
  auditLogs: AuditLog[];
  auditTotal: number;
  auditPage: number;
  auditPageSize: number;
  auditSort: { key: "createdAt" | "actorEmail" | "action" | "targetType" | "description"; direction: "asc" | "desc" };
  onSortChange: (key: "createdAt" | "actorEmail" | "action" | "targetType" | "description") => void;
  auditAction: AuditAction | "";
  auditTargetType: AuditTargetType | "";
  auditActorEmail: string;
  formatAdminDate: (value?: string | null) => string;
  onActionChange: (value: AuditAction | "") => void;
  onTargetTypeChange: (value: AuditTargetType | "") => void;
  onActorEmailChange: (value: string) => void;
  onResetFilters: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

export const AdminAuditLogsPanel: React.FC<AdminAuditLogsPanelProps> = ({
  auditLogs,
  auditTotal,
  auditPage,
  auditPageSize,
  auditSort,
  onSortChange,
  auditAction,
  auditTargetType,
  auditActorEmail,
  formatAdminDate,
  onActionChange,
  onTargetTypeChange,
  onActorEmailChange,
  onResetFilters,
  onPageChange,
  onPageSizeChange,
}) => {
  const { t, i18n } = useTranslation();
  const [panelOpen, setPanelOpen] = React.useState(true);
  const [selectedLog, setSelectedLog] = React.useState<AuditLog | null>(null);
  const dialogTitleRef = React.useRef<HTMLHeadingElement>(null);
  const sortHeading = (key: typeof auditSort.key, label: string) => {
    const Icon = auditSort.key !== key ? ArrowUpDown : auditSort.direction === "asc" ? ArrowUp : ArrowDown;
    return <button type="button" className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap hover:text-primary" onClick={() => onSortChange(key)}>{label}<Icon className={`h-4 w-4 shrink-0 ${auditSort.key === key ? "text-primary" : ""}`} aria-hidden="true" /></button>;
  };
  const sortAria = (key: typeof auditSort.key) => auditSort.key === key ? (auditSort.direction === "asc" ? "ascending" as const : "descending" as const) : "none" as const;

  const getAuditLogDescription = useCallback(
    (log: AuditLog) => {
      const metadata = log.metadata || {};
      const title = metadata.title || "";
      const jobId = metadata.jobId || String(log.targetId || "");
      const hidden = metadata.hidden;

      switch (log.action) {
        case "USER_ROLE_UPDATED":
          return t("admin.auditLogs.descriptions.USER_ROLE_UPDATED", {
            email: metadata.email || "",
            role: t("role." + metadata.newRole, { defaultValue: metadata.newRole }),
            defaultValue: log.description,
          });
        case "USER_RESTRICTION_UPDATED":
          return t("admin.auditLogs.descriptions.USER_RESTRICTION_UPDATED", {
            email: metadata.email || "",
            restricted:
              metadata.restricted === "true"
                ? t("admin.users.restricted")
                : t("admin.users.active"),
            defaultValue: log.description,
          });
        case "USER_DELETED":
          return t("admin.auditLogs.descriptions.USER_DELETED", {
            email: metadata.email || String(log.targetId || ""),
            defaultValue: log.description,
          });
        case "ADMIN_JOB_CREATED":
          return t("admin.auditLogs.descriptions.ADMIN_JOB_CREATED", {
            title,
            defaultValue: log.description,
          });
        case "ADMIN_JOB_UPDATED":
          return t("admin.auditLogs.descriptions.ADMIN_JOB_UPDATED", {
            title,
            status:
              hidden === "true"
                ? t("admin.jobs.filters.hiddenOnly")
                : t("admin.jobs.filters.visibleOnly"),
            defaultValue: log.description,
          });
        case "ADMIN_JOB_TRASHED":
          return t("admin.auditLogs.descriptions.ADMIN_JOB_TRASHED", {
            title,
            defaultValue: log.description,
          });
        case "ADMIN_JOB_RESTORED":
          return t("admin.auditLogs.descriptions.ADMIN_JOB_RESTORED", {
            title,
            defaultValue: log.description,
          });
        case "ADMIN_JOB_DELETED":
          return t("admin.auditLogs.descriptions.ADMIN_JOB_DELETED", {
            jobId,
            defaultValue: log.description,
          });
        case "JOB_APPROVED":
          return t("admin.auditLogs.descriptions.JOB_APPROVED", {
            title,
            defaultValue: log.description,
          });
        case "JOB_REJECTED":
          return t("admin.auditLogs.descriptions.JOB_REJECTED", {
            title,
            defaultValue: log.description,
          });
        case "CATEGORY_CREATED":
          return t("admin.auditLogs.descriptions.CATEGORY_CREATED", {
            label: metadata.label || "",
            categoryKey: metadata.categoryKey || "",
            defaultValue: log.description,
          });
        case "CATEGORY_UPDATED":
          return t("admin.auditLogs.descriptions.CATEGORY_UPDATED", {
            label: metadata.label || "",
            categoryKey: metadata.categoryKey || "",
            defaultValue: log.description,
          });
        case "CATEGORY_DELETED":
          return t("admin.auditLogs.descriptions.CATEGORY_DELETED", {
            categoryOptionId: metadata.categoryOptionId || String(log.targetId || ""),
            defaultValue: log.description,
          });
        case "RECRUITER_APPLICATION_APPROVED":
          return t("admin.auditLogs.descriptions.RECRUITER_APPLICATION_APPROVED", {
            email: metadata.applicantEmail || "",
            defaultValue: log.description,
          });
        case "RECRUITER_APPLICATION_REJECTED":
          return t("admin.auditLogs.descriptions.RECRUITER_APPLICATION_REJECTED", {
            email: metadata.applicantEmail || "",
            defaultValue: log.description,
          });
        case "RECRUITER_FORM_FIELD_CREATED":
          return t("admin.auditLogs.descriptions.RECRUITER_FORM_FIELD_CREATED", {
            label: metadata.label || "",
            name: metadata.name || "",
            defaultValue: log.description,
          });
        case "RECRUITER_FORM_FIELD_UPDATED":
          return t("admin.auditLogs.descriptions.RECRUITER_FORM_FIELD_UPDATED", {
            label: metadata.label || "",
            name: metadata.name || "",
            defaultValue: log.description,
          });
        case "RECRUITER_FORM_FIELD_DELETED":
          return t("admin.auditLogs.descriptions.RECRUITER_FORM_FIELD_DELETED", {
            fieldId: metadata.fieldId || String(log.targetId || ""),
            defaultValue: log.description,
          });
        case "SOCIAL_REPORT_HIDDEN":
          return t("admin.auditLogs.descriptions.SOCIAL_REPORT_HIDDEN", {
            kind: metadata.kind ? t(`network.kinds.${metadata.kind}`, { defaultValue: metadata.kind }) : "",
            targetId: metadata.targetId || String(log.targetId || ""),
            defaultValue: log.description,
          });
        case "SOCIAL_REPORT_DISMISSED":
          return t("admin.auditLogs.descriptions.SOCIAL_REPORT_DISMISSED", {
            kind: metadata.kind ? t(`network.kinds.${metadata.kind}`, { defaultValue: metadata.kind }) : "",
            targetId: metadata.targetId || String(log.targetId || ""),
            defaultValue: log.description,
          });
        default:
          return log.description;
      }
    },
    [t],
  );

  return (
    <Card>
      <CollapsibleCardHeader open={panelOpen} onToggle={() => setPanelOpen((current) => !current)}><CardTitle>{t("admin.auditLogs.title")}</CardTitle></CollapsibleCardHeader>
      <div hidden={!panelOpen}><CardContent className="space-y-4">
        <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                value={auditActorEmail}
                onChange={(event) => onActorEmailChange(event.target.value)}
                placeholder={t("admin.auditLogs.actorPlaceholder")}
                aria-label={t("admin.auditLogs.actorPlaceholder")}
                className="pl-9 h-10 bg-white"
              />
            </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select
              value={auditAction || "all"}
              onValueChange={(value) =>
                onActionChange(value === "all" ? "" : (value as AuditAction))
              }
            >
              <SelectTrigger className="w-full sm:w-44 h-10 bg-white">
                <SelectValue placeholder={t("admin.auditLogs.action")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("admin.auditLogs.allActions")}</SelectItem>
                {AUDIT_ACTIONS.map((action) => (
                  <SelectItem key={action} value={action}>
                    {t(`admin.auditLogs.actions.${action}`, { defaultValue: action })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={auditTargetType || "all"}
              onValueChange={(value) =>
                onTargetTypeChange(value === "all" ? "" : (value as AuditTargetType))
              }
            >
              <SelectTrigger className="w-full sm:w-44 h-10 bg-white">
                <SelectValue placeholder={t("admin.auditLogs.targetType")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("admin.auditLogs.allTargets")}</SelectItem>
                {AUDIT_TARGET_TYPES.map((target) => (
                  <SelectItem key={target} value={target}>
                    {t(`admin.auditLogs.targets.${target}`, { defaultValue: target })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="cta"
              onClick={onResetFilters}
              className="w-auto gap-2"
              disabled={!auditAction && !auditTargetType && !auditActorEmail}
            >
              <RotateCcw className="h-4 w-4" />
              {t("jobs.filters.reset")}
            </Button>
          </div>
        </div>
        <Table className="min-w-[700px] table-fixed">
          <colgroup><col className="w-[13%]" /><col className="w-[17%]" /><col className="w-[19%]" /><col className="w-[14%]" /><col className="w-[37%]" /></colgroup>
          <TableHeader>
            <TableRow>
              <TableHead aria-sort={sortAria("createdAt")}>{sortHeading("createdAt", t("admin.auditLogs.time"))}</TableHead>
              <TableHead aria-sort={sortAria("actorEmail")}>{sortHeading("actorEmail", t("admin.auditLogs.actor"))}</TableHead>
              <TableHead aria-sort={sortAria("action")}>{sortHeading("action", t("admin.auditLogs.action"))}</TableHead>
              <TableHead aria-sort={sortAria("targetType")}>{sortHeading("targetType", t("admin.auditLogs.target"))}</TableHead>
              <TableHead aria-sort={sortAria("description")}>{sortHeading("description", t("common.description"))}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {auditLogs.map((log) => (
              <TableRow key={log.id} tabIndex={0} aria-label={t("admin.auditLogs.detailTitle")} className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary" onClick={() => setSelectedLog(log)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedLog(log); } }}>
                <TableCell className="text-slate-500 text-xs">
                  {log.createdAt && !Number.isNaN(new Date(log.createdAt).getTime()) ? (
                    <time dateTime={log.createdAt} className="flex flex-col whitespace-nowrap leading-5">
                      <span>{new Date(log.createdAt).toLocaleDateString(getAppLocale(i18n.resolvedLanguage))}</span>
                      <span>{new Date(log.createdAt).toLocaleTimeString(getAppLocale(i18n.resolvedLanguage))}</span>
                    </time>
                  ) : formatAdminDate(log.createdAt)}
                </TableCell>
                <TableCell
                  className="font-medium text-slate-800 max-w-[180px] truncate"
                  title={log.actorEmail}
                >
                  {log.actorEmail}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="max-w-full truncate">
                    {t(`admin.auditLogs.actions.${log.action}`, { defaultValue: log.action })}
                  </Badge>
                </TableCell>
                <TableCell
                  className="text-slate-600 max-w-[150px] truncate"
                  title={`${t(`admin.auditLogs.targets.${log.targetType}`, { defaultValue: log.targetType })} #${log.targetId ?? "-"}`}
                >
                  {t(`admin.auditLogs.targets.${log.targetType}`, {
                    defaultValue: log.targetType,
                  })}{" "}
                  #{log.targetId ?? "-"}
                </TableCell>
                <TableCell className="overflow-hidden">
                  <div className="truncate">{getAuditLogDescription(log)}</div>
                  {log.metadata && Object.keys(log.metadata).length > 0 && (
                    <div className="mt-1 truncate text-xs text-muted-foreground">
                      {Object.entries(log.metadata)
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(" · ")}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {auditLogs.length === 0 && (
          <EmptyStateMessage>{t("admin.auditLogs.empty")}</EmptyStateMessage>
        )}
        <PaginationControls
          page={auditPage + 1}
          totalPages={Math.max(1, Math.ceil(auditTotal / auditPageSize))}
          onPageChange={onPageChange}
          pageSize={auditPageSize}
          onPageSizeChange={onPageSizeChange}
        />
      </CardContent></div>
      <Dialog open={Boolean(selectedLog)} onOpenChange={(open) => { if (!open) setSelectedLog(null); }}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl" onOpenAutoFocus={(event) => { event.preventDefault(); dialogTitleRef.current?.focus(); }}>
          <DialogHeader><DialogTitle ref={dialogTitleRef} tabIndex={-1} className="outline-none">{t("admin.auditLogs.detailTitle")}</DialogTitle><DialogDescription>{selectedLog && formatAdminDate(selectedLog.createdAt)}</DialogDescription></DialogHeader>
          {selectedLog && <dl className="space-y-4 text-sm">
            <div><dt className="font-semibold">{t("admin.auditLogs.actor")}</dt><dd className="mt-1 break-all text-muted-foreground">{selectedLog.actorEmail || "—"}</dd></div>
            <div><dt className="font-semibold">{t("admin.auditLogs.action")}</dt><dd className="mt-1 break-words text-muted-foreground">{t(`admin.auditLogs.actions.${selectedLog.action}`, { defaultValue: selectedLog.action })}</dd></div>
            <div><dt className="font-semibold">{t("admin.auditLogs.target")}</dt><dd className="mt-1 break-words text-muted-foreground">{t(`admin.auditLogs.targets.${selectedLog.targetType}`, { defaultValue: selectedLog.targetType })} #{selectedLog.targetId ?? "-"}</dd></div>
            <div><dt className="font-semibold">{t("common.description")}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{getAuditLogDescription(selectedLog)}</dd></div>
            {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && <div><dt className="font-semibold">{t("admin.auditLogs.metadata")}</dt><dd className="mt-1 space-y-1 rounded-lg bg-slate-50 p-3 text-muted-foreground">{Object.entries(selectedLog.metadata).map(([key, value]) => <div key={key} className="break-all"><span className="font-medium text-foreground">{key}:</span> {value}</div>)}</dd></div>}
          </dl>}
        </DialogContent>
      </Dialog>
    </Card>
  );
};
