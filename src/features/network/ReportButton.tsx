import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { ReportKind } from "@/api/network";
import { useNetwork, useNetworkAction } from "./hooks";

export function ReportButton({
  kind,
  targetId,
  iconOnly = false,
  triggerClassName,
}: {
  kind: ReportKind;
  targetId: number;
  iconOnly?: boolean;
  triggerClassName?: string;
}) {
  const { t } = useTranslation();
  const { api, enabled } = useNetwork();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const action = useNetworkAction();

  if (!enabled) return null;

  const triggerButton = iconOnly ? (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t("network.report")}
      className={cn(
        "h-9 w-9 shrink-0 rounded-full text-muted-foreground transition-colors hover:bg-amber-400 hover:text-black",
        triggerClassName,
      )}
    >
      <Flag className="h-4 w-4" aria-hidden="true" />
    </Button>
  ) : (
    <Button
      variant="ghost"
      size="sm"
      className={cn(
        "gap-1.5 text-muted-foreground transition-colors hover:bg-amber-400 hover:text-black",
        triggerClassName,
      )}
    >
      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{t("network.report")}</span>
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {iconOnly ? (
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <DialogTrigger asChild>{triggerButton}</DialogTrigger>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent side="top" className="z-[60] px-2.5 py-1 text-xs font-medium">
              {t("network.report")}
            </TooltipContent>
          </TooltipPortal>
        </Tooltip>
      ) : (
        <DialogTrigger asChild>{triggerButton}</DialogTrigger>
      )}
      <DialogContent className="rounded-xl">
        <DialogHeader>
          <DialogTitle>{t("network.report")}</DialogTitle>
          <DialogDescription>
            {t(kind === "MESSAGE" ? "network.reportPrivate" : "network.reportPublic")}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            action.mutate(async () => {
              await api.report(kind, targetId, reason);
              setOpen(false);
              setReason("");
              toast.success(t("network.reported"));
            });
          }}
        >
          <Textarea
            aria-label={t("network.reason")}
            placeholder={t("network.reason")}
            value={reason}
            maxLength={500}
            required
            onChange={(e) => setReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("network.cancel")}
            </Button>
            <Button disabled={!reason.trim() || action.isPending}>{t("network.submit")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
