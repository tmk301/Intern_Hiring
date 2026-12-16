import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Flag, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { More, Notice } from "./NetworkLayout";

export function ReportsLink() {
  const { enabled } = useNetwork();
  const { t } = useTranslation();
  return enabled ? (
    <Button asChild variant="outline" className="gap-2">
      <Link to="/network/reports">
        <Flag size={16} aria-hidden="true" />
        <span>{t("network.reports")}</span>
      </Link>
    </Button>
  ) : null;
}

export function Moderation() {
  const { api } = useNetwork();
  const { t, i18n } = useTranslation();
  const [reviewed, setReviewed] = useState(false);
  const pages = useNetworkPages(["reports", reviewed], (before) => api.reports(reviewed, before));
  const action = useNetworkAction();
  const items = pages.data?.pages.flat() || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[false, true].map((done) => (
          <Button
            key={String(done)}
            variant={done === reviewed ? "default" : "outline"}
            size="sm"
            aria-pressed={done === reviewed}
            onClick={() => setReviewed(done)}
          >
            {t(done ? "network.reviewHistory" : "network.pendingReports")}
          </Button>
        ))}
      </div>

      {pages.isLoading ? (
        <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
          {t("network.loading")}
        </p>
      ) : pages.isError ? (
        <Notice />
      ) : (
        !items.length && <Notice empty />
      )}

      {items.map((r) => (
        <article
          key={r.id}
          className="space-y-4 rounded-xl border border-border bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline">{t(`network.kinds.${r.kind}`)}</Badge>
              <h2 className="font-semibold text-foreground">#{r.targetId}</h2>
            </div>
            {r.decision && (
              <Badge variant={r.decision === "HIDDEN" ? "destructive" : "secondary"}>
                {t(`network.decisions.${r.decision}`)}
              </Badge>
            )}
          </div>

          {r.kind === "MESSAGE" && (
            <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-foreground/85">
              <Shield size={14} aria-hidden="true" className="shrink-0 text-primary" />
              <span>{t("network.privateReportNotice")}</span>
            </div>
          )}

          <blockquote className="whitespace-pre-wrap break-words rounded-r-lg border-l-4 border-primary bg-secondary/50 px-4 py-3 text-sm text-foreground">
            {r.body || t("network.unavailable")}
          </blockquote>

          <p className="break-words text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{t("network.reason")}:</span> {r.reason}
          </p>

          {r.decision ? (
            <p className="text-xs text-muted-foreground">
              {t(`network.decisions.${r.decision}`)} · {t("network.reviewer", { id: r.reviewedBy })} ·{" "}
              {new Date(r.reviewedAt!).toLocaleString(i18n.language)}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                disabled={action.isPending}
                variant="destructive"
                size="sm"
                onClick={() => action.mutate(() => api.review(r.id, true))}
              >
                {t("network.hide")}
              </Button>
              <Button
                disabled={action.isPending}
                variant="outline"
                size="sm"
                onClick={() => action.mutate(() => api.review(r.id, false))}
              >
                {t("network.dismiss")}
              </Button>
            </div>
          )}
        </article>
      ))}

      <More
        show={pages.hasNextPage}
        busy={pages.isFetchingNextPage}
        onClick={() => void pages.fetchNextPage()}
      />
    </div>
  );
}
