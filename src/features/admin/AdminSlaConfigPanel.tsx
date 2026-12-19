import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CheckCircle2,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Loader2,
  Pencil,
  PlusCircle,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { CollapsibleCardHeader } from "@/components/ui/collapsible-card-header";
import { Input } from "@/components/ui/input";
import { EmptyStateMessage } from "@/components/ui/empty-state-icon";
import { Label } from "@/components/ui/label";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { configApi, type CategoryOption } from "@/lib/api";
import { getErrorMessage } from "@/lib/formatters";
import { paginateItems } from "@/lib/pagination";
import {
  DEFAULT_SLA_BLOCK_THRESHOLD,
  loadSlaBlockThreshold,
  saveSlaBlockThreshold,
} from "@/lib/siteConfig";

type AdminSlaConfigPanelProps = {
  token: string;
};

type ReasonFormState = {
  value: string;
  label: string;
  sortOrder: number;
  active: boolean;
};

const emptyReasonForm: ReasonFormState = {
  value: "",
  label: "",
  sortOrder: 0,
  active: true,
};

export const AdminSlaConfigPanel: React.FC<AdminSlaConfigPanelProps> = ({ token }) => {
  const { t, i18n } = useTranslation();

  // SLA block threshold state
  const [thresholdInput, setThresholdInput] = useState<string>(String(DEFAULT_SLA_BLOCK_THRESHOLD));
  const [loadingThreshold, setLoadingThreshold] = useState(true);
  const [savingThreshold, setSavingThreshold] = useState(false);

  // Rejection reasons CRUD state
  const [reasons, setReasons] = useState<CategoryOption[]>([]);
  const [loadingReasons, setLoadingReasons] = useState(true);
  const [reasonForm, setReasonForm] = useState<ReasonFormState>(emptyReasonForm);
  const [editingReason, setEditingReason] = useState<CategoryOption | null>(null);
  const [submittingReason, setSubmittingReason] = useState(false);
  const [deletingReason, setDeletingReason] = useState<CategoryOption | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [thresholdOpen, setThresholdOpen] = useState(true);
  const [reasonsOpen, setReasonsOpen] = useState(true);
  const reasonLabelRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [sort, setSort] = useState<{ key: "value" | "label" | "sortOrder" | "active"; direction: "asc" | "desc" }>({ key: "sortOrder", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredReasons = useMemo(() => {
    const term = search.trim().toLocaleLowerCase(i18n.resolvedLanguage);
    return reasons.filter((reason) => {
      const active = reason.active !== false;
      return (status === "ALL" || (status === "ACTIVE") === active)
        && (!term || `${reason.value} ${reason.label}`.toLocaleLowerCase(i18n.resolvedLanguage).includes(term));
    }).sort((a, b) => {
      const comparison = sort.key === "sortOrder" ? (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
        : sort.key === "active" ? Number(a.active !== false) - Number(b.active !== false)
          : a[sort.key].localeCompare(b[sort.key], i18n.resolvedLanguage, { sensitivity: "base" });
      return comparison * (sort.direction === "asc" ? 1 : -1);
    });
  }, [reasons, search, status, sort, i18n.resolvedLanguage]);
  const paginatedReasons = useMemo(() => paginateItems(filteredReasons, page, pageSize), [filteredReasons, page, pageSize]);
  const sortHeading = (key: typeof sort.key, label: string) => {
    const Icon = sort.key !== key ? ArrowUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;
    return <button type="button" className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-primary" onClick={() => { setSort((current) => ({ key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" })); setPage(1); }}>{label}<Icon className={`h-4 w-4 ${sort.key === key ? "text-primary" : ""}`} aria-hidden="true" /></button>;
  };
  const sortAria = (key: typeof sort.key) => sort.key === key ? (sort.direction === "asc" ? "ascending" as const : "descending" as const) : "none" as const;

  const loadThreshold = useCallback(async () => {
    setLoadingThreshold(true);
    try {
      const value = await loadSlaBlockThreshold();
      setThresholdInput(String(value));
    } finally {
      setLoadingThreshold(false);
    }
  }, []);

  const loadReasons = useCallback(async () => {
    setLoadingReasons(true);
    try {
      const data = await configApi.listCategoryOptions("REJECTION_REASONS", true);
      const sorted = [...(data ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      setReasons(sorted);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("sla.admin.actionError")));
      setReasons([]);
    } finally {
      setLoadingReasons(false);
    }
  }, [t]);

  useEffect(() => {
    loadThreshold();
    loadReasons();
  }, [loadReasons, loadThreshold]);

  const handleSaveThreshold = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number(thresholdInput);
    if (!Number.isInteger(parsed) || parsed < 1) {
      toast.error(t("sla.admin.thresholdInvalid"));
      return;
    }

    setSavingThreshold(true);
    try {
      const saved = await saveSlaBlockThreshold(parsed, token);
      setThresholdInput(String(saved));
      toast.success(t("sla.admin.saveThresholdSuccess"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("sla.admin.saveThresholdError")));
    } finally {
      setSavingThreshold(false);
    }
  };

  const resetReasonForm = () => {
    setEditingReason(null);
    setReasonForm({
      ...emptyReasonForm,
      sortOrder: reasons.length + 1,
    });
  };

  const startEditReason = (item: CategoryOption) => {
    setEditingReason(item);
    setReasonForm({
      value: item.value,
      label: item.label,
      sortOrder: item.sortOrder ?? 0,
      active: item.active !== false,
    });
    reasonLabelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    reasonLabelRef.current?.focus({ preventScroll: true });
  };

  const handleSubmitReason = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedValue = reasonForm.value.trim();
    const trimmedLabel = reasonForm.label.trim();

    if (!trimmedValue || !trimmedLabel) {
      toast.error(t("sla.admin.validationRequired"));
      return;
    }

    setSubmittingReason(true);
    try {
      const payload: Omit<CategoryOption, "id"> = {
        categoryKey: "REJECTION_REASONS",
        value: trimmedValue,
        label: trimmedLabel,
        sortOrder: Number.isFinite(reasonForm.sortOrder) ? Math.floor(reasonForm.sortOrder) : 0,
        active: reasonForm.active,
      };

      if (editingReason) {
        await configApi.updateCategoryOption(token, editingReason.id, payload);
        toast.success(t("sla.admin.updateSuccess"));
      } else {
        await configApi.createCategoryOption(token, payload);
        toast.success(t("sla.admin.createSuccess"));
      }

      setEditingReason(null);
      setReasonForm(emptyReasonForm);
      await loadReasons();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("sla.admin.actionError")));
    } finally {
      setSubmittingReason(false);
    }
  };

  const confirmDeleteReason = async () => {
    if (!deletingReason) return;
    setDeletingBusy(true);
    try {
      await configApi.deleteCategoryOption(token, deletingReason.id);
      toast.success(t("sla.admin.deleteSuccess"));
      if (editingReason && String(editingReason.id) === String(deletingReason.id)) {
        setEditingReason(null);
        setReasonForm(emptyReasonForm);
      }
      setDeletingReason(null);
      await loadReasons();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("sla.admin.actionError")));
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <>
      <Card>
        <CollapsibleCardHeader open={panelOpen} onToggle={() => setPanelOpen((current) => !current)}>
          <CardTitle>{t("sla.admin.sectionTitle")}</CardTitle>
        </CollapsibleCardHeader>
        <div hidden={!panelOpen}><CardContent className="space-y-5">

      {/* Card 1: SLA Block Threshold */}
      <Card className="border-slate-200 shadow-none">
        <CollapsibleCardHeader open={thresholdOpen} onToggle={() => setThresholdOpen((current) => !current)}>
          <div className="space-y-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-[#2463EB]" aria-hidden="true" />
            {t("sla.admin.thresholdCardTitle")}
          </CardTitle>
          <CardDescription>{t("sla.admin.thresholdCardDesc")}</CardDescription>
          </div>
        </CollapsibleCardHeader>
        <div hidden={!thresholdOpen}><CardContent>
          {loadingThreshold ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-6 w-6 animate-spin text-[#2463EB]" />
            </div>
          ) : (
            <form
              onSubmit={handleSaveThreshold}
              className="flex flex-col gap-4 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-2 max-w-md">
                <Label htmlFor="admin-sla-block-threshold">{t("sla.admin.thresholdLabel")}</Label>
                <Input
                  id="admin-sla-block-threshold"
                  type="number"
                  min={1}
                  step={1}
                  value={thresholdInput}
                  disabled={savingThreshold}
                  onChange={(event) => setThresholdInput(event.target.value)}
                  className="h-11 bg-white"
                />
                <p className="text-xs text-muted-foreground">{t("sla.admin.thresholdHelper")}</p>
              </div>
              <Button type="submit" variant="cta" disabled={savingThreshold} className="h-11 self-end sm:ml-auto sm:mt-7 sm:self-start">
                {savingThreshold ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    {t("sla.admin.savingThreshold")}
                  </>
                ) : (
                  <>
                    <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    {t("sla.admin.saveThreshold")}
                  </>
                )}
              </Button>
            </form>
          )}
        </CardContent></div>
      </Card>

      {/* Card 2: REJECTION_REASONS CRUD */}
      <Card className="border-slate-200 shadow-none">
        <CollapsibleCardHeader open={reasonsOpen} onToggle={() => setReasonsOpen((current) => !current)}>
          <div className="space-y-2">
          <CardTitle className="text-lg">{t("sla.admin.reasonsCardTitle")}</CardTitle>
          <CardDescription>{t("sla.admin.reasonsCardDesc")}</CardDescription>
          </div>
        </CollapsibleCardHeader>
        <div hidden={!reasonsOpen}><CardContent className="space-y-6">
          <form
            onSubmit={handleSubmitReason}
            className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2 xl:grid-cols-12"
          >
            <div className="space-y-2 xl:col-span-4">
              <Label htmlFor="rejection-reason-value">{t("sla.admin.valueLabel")} *</Label>
              <Input
                id="rejection-reason-value"
                value={reasonForm.value}
                disabled={submittingReason}
                onChange={(event) =>
                  setReasonForm((current) => ({ ...current, value: event.target.value }))
                }
                placeholder={t("sla.admin.valuePlaceholder")}
                className="h-10 bg-white font-mono text-xs"
              />
            </div>

            <div className="space-y-2 xl:col-span-4">
              <Label htmlFor="rejection-reason-label">{t("sla.admin.labelLabel")} *</Label>
              <Input
                id="rejection-reason-label"
                ref={reasonLabelRef}
                value={reasonForm.label}
                disabled={submittingReason}
                onChange={(event) =>
                  setReasonForm((current) => ({ ...current, label: event.target.value }))
                }
                placeholder={t("sla.admin.labelPlaceholder")}
                className="h-10 bg-white"
              />
            </div>

            <div className="space-y-2 xl:col-span-2">
              <Label htmlFor="rejection-reason-order">{t("sla.admin.sortOrderLabel")}</Label>
              <Input
                id="rejection-reason-order"
                type="number"
                value={reasonForm.sortOrder}
                disabled={submittingReason}
                onChange={(event) =>
                  setReasonForm((current) => ({
                    ...current,
                    sortOrder: Number(event.target.value) || 0,
                  }))
                }
                className="h-10 bg-white"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-5 xl:col-span-2">
              <Label htmlFor="rejection-reason-active" className="cursor-pointer text-sm">
                {t("sla.admin.activeLabel")}
              </Label>
              <Switch
                id="rejection-reason-active"
                checked={reasonForm.active}
                disabled={submittingReason}
                onCheckedChange={(checked) =>
                  setReasonForm((current) => ({ ...current, active: checked }))
                }
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 md:col-span-2 xl:col-span-12">
              {editingReason && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={submittingReason}
                  onClick={resetReasonForm}
                >
                  {t("sla.admin.cancelEdit")}
                </Button>
              )}
              <Button type="submit" variant="cta" disabled={submittingReason}>
                {submittingReason ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : editingReason ? (
                  <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                ) : (
                  <PlusCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                )}
                {editingReason ? t("common.save") : t("sla.admin.addReason")}
              </Button>
            </div>
          </form>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={t("sla.admin.reasonSearch")} aria-label={t("sla.admin.reasonSearch")} className="h-10 bg-white pl-9" />
            </div>
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
              <SelectTrigger className="h-10 w-full sm:w-48" aria-label={t("common.status")}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">{t("sla.admin.allStatuses")}</SelectItem>
                <SelectItem value="ACTIVE">{t("sla.admin.activeStatus")}</SelectItem>
                <SelectItem value="INACTIVE">{t("sla.admin.inactiveStatus")}</SelectItem>
              </SelectContent>
            </Select>
            <Button type="button" variant="cta" className="self-end sm:ml-auto" disabled={!search && status === "ALL"} onClick={() => { setSearch(""); setStatus("ALL"); setPage(1); }}><RotateCcw className="h-4 w-4" />{t("sla.admin.resetFilters")}</Button>
          </div>

          {loadingReasons ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-7 w-7 animate-spin text-[#2463EB]" />
            </div>
          ) : filteredReasons.length === 0 ? (
            <EmptyStateMessage className="rounded-xl border border-dashed border-slate-200 py-10">
              {t(reasons.length === 0 ? "sla.admin.emptyReasons" : "sla.admin.noMatchingReasons")}
            </EmptyStateMessage>
          ) : (
            <>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead aria-sort={sortAria("value")}>{sortHeading("value", t("sla.admin.valueLabel"))}</TableHead>
                    <TableHead aria-sort={sortAria("label")}>{sortHeading("label", t("sla.admin.labelLabel"))}</TableHead>
                    <TableHead className="text-center" aria-sort={sortAria("sortOrder")}>{sortHeading("sortOrder", t("sla.admin.sortOrderLabel"))}</TableHead>
                    <TableHead aria-sort={sortAria("active")}>{sortHeading("active", t("common.status"))}</TableHead>
                    <TableHead className="text-center">{t("common.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedReasons.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-mono text-xs font-semibold text-slate-900">
                        {item.value}
                      </TableCell>
                      <TableCell className="text-sm text-slate-700">{item.label}</TableCell>
                      <TableCell className="text-center text-xs text-slate-600">
                        {item.sortOrder ?? 0}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            item.active !== false
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-300 bg-slate-100 text-slate-600"
                          }
                        >
                          {item.active !== false ? (
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <XCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {item.active !== false
                            ? t("sla.admin.activeStatus")
                            : t("sla.admin.inactiveStatus")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-center gap-2">
                          <ActionIconButton
                            icon={Pencil}
                            label={t("sla.admin.editReason")}
                            variantStyle="show"
                            onClick={() => startEditReason(item)}
                          />
                          <ActionIconButton
                            icon={Trash2}
                            label={t("sla.admin.deleteReason")}
                            variantStyle="delete"
                            onClick={() => setDeletingReason(item)}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            </>
          )}
          {!loadingReasons && <PaginationControls page={paginatedReasons.page} totalPages={paginatedReasons.totalPages} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={setPageSize} />}
        </CardContent></div>
      </Card>
        </CardContent></div>
      </Card>

      <AlertDialog
        open={Boolean(deletingReason)}
        onOpenChange={(open) => {
          if (!open && !deletingBusy) setDeletingReason(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("sla.admin.deleteReasonTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("sla.admin.deleteReasonConfirm", {
                label: deletingReason?.label || deletingReason?.value || "-",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingBusy}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deletingBusy}
              onClick={confirmDeleteReason}
            >
              {deletingBusy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {t("sla.admin.deleteReason")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
