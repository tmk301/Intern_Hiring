import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { EmptyStateMessage } from "@/components/ui/empty-state-icon";
import {
  BriefcaseBusiness,
  FileText,
  Globe,
  History,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquareOff,
  UsersRound,
  Video,
} from "lucide-react";
import {
  formatFileSize,
  resolveSocialMediaUrl,
  type CommentPolicy,
  type Post,
  type PostAttachment,
  type PostRevision,
  type PostVisibility,
} from "@/api/network";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useNetwork } from "./hooks";
import { Face } from "./People";

function attachmentsSignature(items: PostAttachment[] | undefined): string {
  return (items || [])
    .map((a) => `${a.kind}|${a.url}|${a.fileName}|${a.sizeBytes}`)
    .join(";");
}

function VisibilityPill({ visibility }: { visibility: PostVisibility }) {
  const { t } = useTranslation();
  const Icon =
    visibility === "ONLY_ME" ? Lock : visibility === "CONNECTIONS" ? UsersRound : Globe;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2 py-0.5 text-[11px] text-muted-foreground">
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t(`network.visibility.${visibility}`)}</span>
    </span>
  );
}

function CommentPolicyPill({ policy }: { policy: CommentPolicy }) {
  const { t } = useTranslation();
  const Icon =
    policy === "DISABLED" ? MessageSquareOff : policy === "CONNECTIONS" ? UsersRound : MessageCircle;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-white px-2 py-0.5 text-[11px] text-muted-foreground">
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t(`network.commentPolicy.${policy}`)}</span>
    </span>
  );
}

export function PostEditHistoryDialog({
  open,
  onOpenChange,
  post,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post: Post;
}) {
  const { t, i18n } = useTranslation();
  const { api, id: viewerId } = useNetwork();

  const historyQuery = useQuery<PostRevision[]>({
    queryKey: ["network", viewerId, "post-history", post.id, post.editCount ?? 0, post.editedAt ?? ""],
    queryFn: () => api.postHistory(post.id),
    enabled: open && viewerId > 0,
    staleTime: 10_000,
  });

  const revisions = historyQuery.data || [];
  const totalEdits = Math.max(post.editCount ?? 0, Math.max(0, revisions.length - 1));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <History className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{t("network.editHistory.title")}</span>
          </DialogTitle>
          <DialogDescription asChild>
            <div className="mt-1.5 flex items-center gap-2.5 text-xs text-muted-foreground">
              <Face url={post.avatarUrl} size="sm" />
              <span className="font-semibold text-foreground">{post.name}</span>
              <span aria-hidden="true">·</span>
              <span>
                {totalEdits === 1
                  ? t("network.editHistory.totalEditsOne")
                  : t("network.editHistory.totalEdits", { count: totalEdits })}
              </span>
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {historyQuery.isLoading ? (
            <div
              role="status"
              className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"
            >
              <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
              <span>{t("network.loading")}</span>
            </div>
          ) : historyQuery.isError ? (
            <p role="status" className="py-10 text-center text-sm text-destructive">
              {t("network.error")}
            </p>
          ) : revisions.length === 0 ? (
            <EmptyStateMessage className="py-10">
              {t("network.editHistory.empty")}
            </EmptyStateMessage>
          ) : (
            <ol className="relative space-y-5 before:absolute before:bottom-3 before:left-[9px] before:top-3 before:w-px before:bg-border">
              {revisions.map((rev, index) => {
                const older = revisions[index + 1];
                const changedFields: string[] = [];
                if (older) {
                  if (rev.body !== older.body) {
                    changedFields.push(t("network.editHistory.changedBody"));
                  }
                  if (attachmentsSignature(rev.attachments) !== attachmentsSignature(older.attachments)) {
                    changedFields.push(t("network.editHistory.changedAttachments"));
                  }
                  if (rev.sharedJob !== older.sharedJob || rev.jobId !== older.jobId) {
                    changedFields.push(t("network.editHistory.changedJob"));
                  }
                  if (rev.visibility !== older.visibility) {
                    changedFields.push(t("network.editHistory.changedVisibility"));
                  }
                  if (rev.commentPolicy !== older.commentPolicy) {
                    changedFields.push(t("network.editHistory.changedCommentPolicy"));
                  }
                }

                const images = (rev.attachments || []).filter((a) => a.kind === "IMAGE");
                const videos = (rev.attachments || []).filter((a) => a.kind === "VIDEO");
                const files = (rev.attachments || []).filter((a) => a.kind === "FILE");

                return (
                  <li key={`${rev.versionNo}-${rev.id}`} className="relative pl-7">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-0 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 bg-white",
                        rev.current ? "border-primary" : "border-slate-300",
                      )}
                    >
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full",
                          rev.current ? "bg-primary" : "bg-slate-400",
                        )}
                      />
                    </span>

                    <div
                      className={cn(
                        "space-y-3 rounded-xl border p-4",
                        rev.current
                          ? "border-primary/30 bg-primary/[0.03]"
                          : "border-border bg-secondary/25",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                              rev.current
                                ? "bg-primary text-primary-foreground"
                                : rev.versionNo === 1
                                  ? "bg-slate-200 text-slate-700"
                                  : "bg-secondary text-foreground",
                            )}
                          >
                            {rev.current
                              ? t("network.editHistory.currentVersion")
                              : rev.versionNo === 1
                                ? t("network.editHistory.originalVersion")
                                : t("network.editHistory.versionNumber", {
                                    version: rev.versionNo,
                                  })}
                          </span>
                          <time
                            dateTime={rev.timestamp}
                            className="text-xs text-muted-foreground"
                          >
                            {new Date(rev.timestamp).toLocaleString(i18n.language)}
                          </time>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <VisibilityPill visibility={rev.visibility || "PUBLIC"} />
                          <CommentPolicyPill policy={rev.commentPolicy || "EVERYONE"} />
                        </div>
                      </div>

                      {changedFields.length > 0 && (
                        <p className="text-[11px] font-medium text-primary">
                          {t("network.editHistory.changedLabel", {
                            fields: changedFields.join(", "),
                          })}
                        </p>
                      )}

                      {rev.body ? (
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                          {rev.body}
                        </p>
                      ) : (
                        <p className="text-xs italic text-muted-foreground">
                          {t("network.editHistory.noTextBody")}
                        </p>
                      )}

                      {images.length > 0 && (
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {images.map((img, idx) => (
                            <a
                              key={`${img.url}-${idx}`}
                              href={resolveSocialMediaUrl(img.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="group overflow-hidden rounded-lg border border-border bg-white"
                            >
                              <img
                                src={resolveSocialMediaUrl(img.url)}
                                alt={img.fileName}
                                loading="lazy"
                                className="h-24 w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                              />
                            </a>
                          ))}
                        </div>
                      )}

                      {(videos.length > 0 || files.length > 0) && (
                        <div className="space-y-1.5">
                          {videos.map((vid, idx) => (
                            <a
                              key={`${vid.url}-${idx}`}
                              href={resolveSocialMediaUrl(vid.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
                            >
                              <Video className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                              <span className="min-w-0 flex-1 truncate font-medium">
                                {vid.fileName}
                              </span>
                              <span className="shrink-0 opacity-80">
                                {formatFileSize(vid.sizeBytes)}
                              </span>
                            </a>
                          ))}
                          {files.map((file, idx) => (
                            <a
                              key={`${file.url}-${idx}`}
                              href={resolveSocialMediaUrl(file.url)}
                              target="_blank"
                              rel="noreferrer"
                              download={file.fileName}
                              className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
                            >
                              <FileText
                                className="h-4 w-4 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                              <span className="min-w-0 flex-1 truncate font-medium">
                                {file.fileName}
                              </span>
                              <span className="shrink-0 opacity-80">
                                {formatFileSize(file.sizeBytes)}
                              </span>
                            </a>
                          ))}
                        </div>
                      )}

                      {rev.sharedJob && (
                        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-white px-3 py-2 text-xs">
                          <BriefcaseBusiness
                            className="h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          {rev.jobTitle ? (
                            <span className="min-w-0 truncate">
                              <span className="font-semibold text-foreground">{rev.jobTitle}</span>
                              {rev.company && (
                                <span className="text-muted-foreground"> · {rev.company}</span>
                              )}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">{t("network.closedJob")}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
