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
import type { ReportKind } from "@/api/network";
import { useNetwork, useNetworkAction } from "./hooks";

export function ReportButton({ kind, targetId }: { kind: ReportKind; targetId: number }) {
  const { t } = useTranslation();
  const { api, enabled } = useNetwork();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const action = useNetworkAction();

  if (!enabled) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("network.report")}</span>
        </Button>
      </DialogTrigger>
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
