import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  BriefcaseBusiness,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  Paperclip,
  Send,
  Share2,
  UploadCloud,
  UsersRound,
  Video,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  formatFileSize,
  resolveSocialMediaUrl,
  type Conversation,
  type MessageAttachment,
  type MessageAttachmentKind,
  type SharedPost,
} from "@/api/network";
import { cn } from "@/lib/utils";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { insertTextAtCursor } from "./emojiData";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { More, Notice } from "./NetworkLayout";
import { Face, PersonName } from "./People";
import { ReportButton } from "./ReportButton";

const MAX_MESSAGE_ATTACHMENT_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);

function SharedPostBubbleCard({
  sharedPost,
  mine,
}: {
  sharedPost?: SharedPost | null;
  mine: boolean;
}) {
  const { t, i18n } = useTranslation();

  if (!sharedPost) {
    return (
      <div
        className={cn(
          "mb-1.5 rounded-lg border border-dashed px-3 py-2 text-xs",
          mine
            ? "border-white/30 bg-white/10 text-blue-100"
            : "border-border bg-white/70 text-muted-foreground",
        )}
      >
        {t("network.sharedPostUnavailable")}
      </div>
    );
  }

  const firstImage = (sharedPost.attachments || []).find((a) => a.kind === "IMAGE");
  const videoCount = (sharedPost.attachments || []).filter((a) => a.kind === "VIDEO").length;
  const fileCount = (sharedPost.attachments || []).filter((a) => a.kind === "FILE").length;

  return (
    <Link
      to={`/feed?post=${sharedPost.id}`}
      className="mb-1.5 block min-w-[220px] max-w-xs space-y-2 rounded-xl border border-border/80 bg-white p-3 text-left text-foreground shadow-sm transition hover:border-primary/50 hover:shadow"
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-primary">
        <span className="inline-flex items-center gap-1">
          <Share2 size={11} aria-hidden="true" />
          <span>{t("network.sharedPostMessageBadge")}</span>
        </span>
        <ExternalLink size={11} aria-hidden="true" className="shrink-0 opacity-75" />
      </div>

      <div className="flex items-center gap-2">
        <Face url={sharedPost.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-foreground">{sharedPost.name}</p>
          <time dateTime={sharedPost.createdAt} className="text-[10px] text-muted-foreground">
            {new Date(sharedPost.createdAt).toLocaleString(i18n.language)}
          </time>
        </div>
      </div>

      {sharedPost.body && (
        <p className="line-clamp-3 whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground">
          {sharedPost.body}
        </p>
      )}

      {firstImage && (
        <img
          src={resolveSocialMediaUrl(firstImage.url)}
          alt={firstImage.fileName}
          loading="lazy"
          className="max-h-36 w-full rounded-lg border border-border object-cover"
        />
      )}

      {(videoCount > 0 || fileCount > 0) && (
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
          {videoCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Video size={12} className="text-primary" aria-hidden="true" />
              <span>
                {videoCount} {t("network.video")}
              </span>
            </span>
          )}
          {fileCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <FileText size={12} className="text-amber-600" aria-hidden="true" />
              <span>
                {fileCount} {t("network.file")}
              </span>
            </span>
          )}
        </div>
      )}

      {sharedPost.sharedJob && sharedPost.jobTitle && (
        <div className="flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/5 px-2 py-1 text-[11px] font-medium text-primary">
          <BriefcaseBusiness size={12} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{sharedPost.jobTitle}</span>
        </div>
      )}
    </Link>
  );
}

function Thread({ conversation }: { conversation: Conversation }) {
  const { id, api, online } = useNetwork();
  const cache = useQueryClient();
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<MessageAttachment | null>(null);
  const pending = useRef<{ signature: string; key: string } | null>(null);
  const [visible, setVisible] = useState(document.visibilityState === "visible");
  const lastRead = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const action = useNetworkAction();
  const pages = useNetworkPages(["history", conversation.id], (before) =>
    api.history(conversation.id, before),
  );
  const history = pages.data?.pages.flat().slice().reverse() || [];
  const latest = history[history.length - 1]?.id || 0;
  const scroller = useRef<HTMLDivElement>(null);
  const nearEnd = useRef(true);

  useEffect(() => {
    const onVisibility = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (nearEnd.current && scroller.current) {
      scroller.current.scrollTop = scroller.current.scrollHeight;
    }
  }, [latest]);

  useEffect(() => {
    if (!visible || !latest || !conversation.unread || latest <= lastRead.current) return;
    lastRead.current = latest;
    void api
      .read(conversation.id, latest)
      .then(() => cache.invalidateQueries({ queryKey: ["network", id, "inbox"] }))
      .catch(() => {
        lastRead.current = 0;
      });
  }, [api, cache, id, conversation.id, conversation.unread, latest, visible]);

  const handleUploadAttachment = async (files: File[], explicitKind?: MessageAttachmentKind) => {
    if (!files.length || !conversation.writable) return;
    if (attachment || uploading) {
      toast.error(t("network.messageMediaLimits.onlyOne"));
      return;
    }
    if (files.length > 1) {
      toast.error(t("network.messageMediaLimits.onlyOne"));
    }
    const file = files[0];
    const kind: MessageAttachmentKind =
      explicitKind ?? (ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase()) ? "IMAGE" : "FILE");

    if (kind === "IMAGE" && file.type && !ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
      toast.error(t("network.mediaLimits.invalidImageType"));
      return;
    }
    if (file.size <= 0) {
      toast.error(t("network.mediaLimits.uploadFailed"));
      return;
    }
    if (file.size > MAX_MESSAGE_ATTACHMENT_BYTES) {
      toast.error(t("network.messageMediaLimits.tooLarge"));
      return;
    }

    setUploading(true);
    try {
      const uploaded = await api.uploadMessageMedia(file, kind);
      setAttachment(uploaded);
    } catch {
      toast.error(t("network.mediaLimits.uploadFailed"));
    } finally {
      setUploading(false);
    }
  };

  const canSend = Boolean((draft.trim() || attachment) && conversation.writable && !action.isPending && !uploading);

  // A lost POST response leaves the draft, staged attachment, and idempotency key intact.
  const send = () => {
    const body = draft.trim();
    if ((!body && !attachment) || !conversation.writable || uploading) return;
    const signature = `${body}\n${attachment?.url ?? ""}`;
    if (pending.current?.signature !== signature) {
      pending.current = { signature, key: crypto.randomUUID() };
    }
    const key = pending.current.key;
    const payloadAttachment = attachment;
    action.mutate(async () => {
      await api.send(conversation.id, body, key, payloadAttachment);
      pending.current = null;
      setDraft("");
      setAttachment(null);
      nearEnd.current = true;
    });
  };

  const handleDragEnter = (e: React.DragEvent) => {
    if (!conversation.writable) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current += 1;
    if (e.dataTransfer.types.includes("Files")) setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!conversation.writable) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setIsDragging(false);
    if (!conversation.writable) return;
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length) void handleUploadAttachment(dropped);
  };

  return (
    <>
      <section className="flex min-w-0 flex-col rounded-xl border border-border bg-white shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Face url={conversation.avatarUrl} userId={conversation.peerId} name={conversation.name} />
            <h2 className="min-w-0 truncate">
              <PersonName id={conversation.peerId} name={conversation.name} />
            </h2>
          </div>
          <span
            role="status"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
              online
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {online ? (
              <Wifi size={13} aria-hidden="true" />
            ) : (
              <WifiOff size={13} aria-hidden="true" />
            )}
            <span>{t(online ? "network.live" : "network.reconnecting")}</span>
          </span>
        </header>

        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            nearEnd.current = el.scrollHeight - el.clientHeight - el.scrollTop < 72;
          }}
          className="h-[48vh] min-h-72 space-y-3 overflow-auto p-5"
        >
          <More
            show={pages.hasNextPage}
            busy={pages.isFetchingNextPage}
            onClick={() => void pages.fetchNextPage()}
          />
          {pages.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("network.loading")}
            </p>
          ) : pages.isError ? (
            <Notice />
          ) : (
            !history.length && <Notice empty />
          )}
          {history.map((m) => {
            const mine = m.senderId === id;
            const att = !m.hidden ? m.attachment : null;
            return (
              <div key={m.id} className={mine ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-2.5 shadow-sm ${
                    mine
                      ? "bg-primary text-primary-foreground"
                      : "border border-border/60 bg-secondary text-foreground"
                  }`}
                >
                  {m.hidden ? (
                    <p className="whitespace-pre-wrap break-words text-sm italic leading-relaxed opacity-80">
                      {t("network.hiddenMessage")}
                    </p>
                  ) : (
                    <>
                      {att && att.kind === "IMAGE" && (
                        <button
                          type="button"
                          onClick={() => setLightboxImage(att)}
                          className="mb-1.5 block overflow-hidden rounded-lg border border-black/10 bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                        >
                          <img
                            src={resolveSocialMediaUrl(att.url)}
                            alt={att.fileName}
                            loading="lazy"
                            className="max-h-60 max-w-full rounded-lg object-cover transition-opacity hover:opacity-95"
                          />
                        </button>
                      )}
                      {att && att.kind === "FILE" && (
                        <a
                          href={resolveSocialMediaUrl(att.url)}
                          target="_blank"
                          rel="noreferrer"
                          download={att.fileName}
                          className={cn(
                            "mb-1.5 flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs transition-colors",
                            mine
                              ? "border-white/25 bg-white/15 text-white hover:bg-white/25"
                              : "border-border bg-white text-foreground hover:border-primary/40 hover:bg-primary/5",
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText
                              size={16}
                              className={cn("shrink-0", mine ? "text-white" : "text-primary")}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{att.fileName}</p>
                              <p className={cn("text-[11px]", mine ? "text-blue-100" : "text-muted-foreground")}>
                                {formatFileSize(att.sizeBytes)}
                              </p>
                            </div>
                          </div>
                          <Download size={14} className="shrink-0 opacity-90" aria-hidden="true" />
                        </a>
                      )}
                      {m.sharedPostId != null && (
                        <SharedPostBubbleCard sharedPost={m.sharedPost} mine={mine} />
                      )}
                      {m.body && (
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                          {m.body}
                        </p>
                      )}
                    </>
                  )}
                  <div
                    className={`mt-1 flex flex-wrap items-center gap-1 text-xs ${
                      mine ? "text-blue-100" : "text-muted-foreground"
                    }`}
                  >
                    <time dateTime={m.createdAt}>
                      {new Date(m.createdAt).toLocaleString(i18n.language)}
                    </time>
                    {!mine && !m.hidden && <ReportButton kind="MESSAGE" targetId={m.id} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {conversation.writable ? (
          <form
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={cn(
              "relative space-y-2.5 border-t border-border bg-secondary/30 p-4 transition-colors",
              isDragging && "bg-primary/10",
            )}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            {isDragging && (
              <div className="pointer-events-none absolute inset-2 z-10 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-primary/10 backdrop-blur-[1px]">
                <UploadCloud className="h-5 w-5 text-primary" aria-hidden="true" />
                <span className="text-xs font-semibold text-primary">
                  {t("network.messageDropHint")}
                </span>
              </div>
            )}

            {uploading && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-primary"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{t("network.uploadingMedia")}</span>
              </div>
            )}

            {attachment && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white px-3 py-2 shadow-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  {attachment.kind === "IMAGE" ? (
                    <img
                      src={resolveSocialMediaUrl(attachment.url)}
                      alt={attachment.fileName}
                      className="h-12 w-12 shrink-0 rounded-lg border border-border object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{attachment.fileName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatFileSize(attachment.sizeBytes)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t("network.removeAttachment")}
                  onClick={() => setAttachment(null)}
                  className="rounded-full p-1 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <Textarea
              ref={textareaRef}
              aria-label={t("network.writeMessage")}
              className="min-h-20 bg-white"
              value={draft}
              maxLength={4000}
              disabled={action.isPending}
              placeholder={t("network.writeMessage")}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && canSend) {
                  e.preventDefault();
                  send();
                }
              }}
            />

            <input
              ref={imageInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                void handleUploadAttachment(files, "IMAGE");
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                void handleUploadAttachment(files, "FILE");
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <EmojiPickerPopover
                  disabled={action.isPending}
                  align="start"
                  side="top"
                  onSelect={(emoji) =>
                    insertTextAtCursor(textareaRef.current, draft, setDraft, emoji, 4000)
                  }
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={action.isPending || uploading || Boolean(attachment)}
                  title={attachment ? t("network.messageMediaLimits.onlyOne") : t("network.photo")}
                  className="h-8 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
                  onClick={() => imageInputRef.current?.click()}
                >
                  <ImageIcon className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span className="text-xs">{t("network.photo")}</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={action.isPending || uploading || Boolean(attachment)}
                  title={attachment ? t("network.messageMediaLimits.onlyOne") : t("network.file")}
                  className="h-8 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2 text-slate-700 hover:bg-amber-50 hover:text-amber-700"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-4 w-4 text-amber-600" aria-hidden="true" />
                  <span className="text-xs">{t("network.file")}</span>
                </Button>
                <span className="hidden pl-1 text-[11px] text-muted-foreground sm:inline">
                  {t("network.messageMediaHint")}
                </span>
              </div>

              <Button type="submit" size="sm" disabled={!canSend} className="w-auto gap-1.5 px-4">
                <Send size={15} aria-hidden="true" />
                <span>{t("network.send")}</span>
              </Button>
            </div>
          </form>
        ) : (
          <div
            role="status"
            className="flex items-center gap-2 border-t border-border bg-secondary/50 px-5 py-4 text-sm text-muted-foreground"
          >
            <Lock size={15} aria-hidden="true" />
            <span>{t("network.readOnly")}</span>
          </div>
        )}
      </section>

      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-4xl border-0 bg-black/95 p-2 text-white">
          <DialogTitle className="sr-only">{lightboxImage?.fileName}</DialogTitle>
          <DialogDescription className="sr-only">{lightboxImage?.fileName}</DialogDescription>
          {lightboxImage && (
            <img
              src={resolveSocialMediaUrl(lightboxImage.url)}
              alt={lightboxImage.fileName}
              className="mx-auto max-h-[82vh] w-auto rounded-lg object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Inbox() {
  const { threadId } = useParams();
  const { inbox } = useNetwork();
  const { t } = useTranslation();

  const selected = inbox.find((c) => c.id === Number(threadId)) || (!threadId ? inbox[0] : undefined);

  return (
    <div className="grid items-start gap-5 md:grid-cols-[18rem_minmax(0,1fr)]">
      <aside className="max-h-72 overflow-y-auto rounded-xl border border-border bg-white p-3 shadow-sm md:max-h-[68vh]">
        <h2 className="px-2 pb-2.5 pt-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          {t("network.messages")}
        </h2>
        <div className="space-y-1">
          {inbox.map((c) => (
            <Link
              key={c.id}
              to={`/messages/${c.id}`}
              className={`flex items-center gap-2.5 rounded-lg p-2.5 text-sm transition-colors ${
                c.id === selected?.id
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-foreground hover:bg-secondary"
              }`}
            >
              <Face url={c.avatarUrl} />
              <span className="min-w-0 flex-1 truncate">
                {c.name || t("network.member", { id: c.peerId })}
              </span>
              {c.unread > 0 && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                  {c.unread > 99 ? "99+" : c.unread}
                </span>
              )}
            </Link>
          ))}
        </div>
        {!inbox.length && (
          <div className="space-y-3 p-2">
            <p className="text-sm text-muted-foreground">{t("network.emptyInbox")}</p>
            <Button asChild variant="outline" size="sm" className="w-full gap-1.5">
              <Link to="/network">
                <UsersRound size={15} aria-hidden="true" />
                <span>{t("network.browsePeople")}</span>
              </Link>
            </Button>
          </div>
        )}
      </aside>

      {selected ? <Thread key={selected.id} conversation={selected} /> : <Notice empty={!threadId} />}
    </div>
  );
}
