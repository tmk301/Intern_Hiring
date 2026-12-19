import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { EmptyStateIcon } from "@/components/ui/empty-state-icon";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { useNetwork } from "./hooks";

export function NetworkLayout({
  children,
  title,
  subtitle,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
}) {
  const { t } = useTranslation();
  const { id, loading, enabled, failed } = useNetwork();
  const { pathname } = useLocation();

  return (
    <main className="min-h-screen bg-slate-50 text-foreground">
      <header className="hero-gradient py-8 text-white shadow-sm">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-4xl">
            {title || t("network.title")}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-blue-100/90">
            {subtitle || t("network.subtitle")}
          </p>
        </div>
      </header>

      <div className="container mx-auto max-w-6xl px-4 py-8">
        {loading ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
            {t("network.loading")}
          </p>
        ) : failed ? (
          <Notice />
        ) : !enabled ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
            {t("network.unavailable")}
          </p>
        ) : (
          <section key={id + "-" + pathname}>{children}</section>
        )}
      </div>
    </main>
  );
}

export function Notice({ empty = false }: { empty?: boolean }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className={`rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm ${empty ? "text-center" : ""}`}
    >
      {empty && <EmptyStateIcon />}
      {t(empty ? "network.empty" : "network.error")}
    </div>
  );
}

export function More({ show, busy, onClick }: { show: boolean; busy: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return show ? (
    <div className="flex justify-center pt-2">
      <Button type="button" variant="outline" disabled={busy} onClick={onClick}>
        {t("network.more")}
      </Button>
    </div>
  ) : null;
}

export function ConfirmActionDialog({
  trigger,
  triggerTooltip,
  title,
  description,
  confirmLabel,
  destructive = false,
  busy = false,
  onConfirm,
}: {
  trigger: ReactNode;
  triggerTooltip?: string;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  return (
    <AlertDialog>
      {triggerTooltip ? (
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
              {triggerTooltip}
            </TooltipContent>
          </TooltipPortal>
        </Tooltip>
      ) : (
        <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      )}
      <AlertDialogContent className="rounded-xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t("network.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            className={
              destructive
                ? "bg-destructive text-destructive-foreground hover:bg-destructive-dark"
                : undefined
            }
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
