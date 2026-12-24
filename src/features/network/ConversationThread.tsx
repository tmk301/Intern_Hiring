import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  BellOff,
  BriefcaseBusiness,
  Check,
  CheckCheck,
  Download,
  ExternalLink,
  FileText,
  Heart,
  Image as ImageIcon,
  Loader2,
  Lock,
  Maximize2,
  Paperclip,
  Send,
  Share2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import {
  formatFileSize,
  resolveSocialMediaUrl,
  type Conversation,
  type MessageAttachment,
  type MessageAttachmentKind,
  type SharedPost,
} from "@/api/network";
import { cn } from "@/lib/utils";
import { ConversationMenu } from "./ConversationMenu";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { insertTextAtCursor } from "./emojiData";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { More, Notice } from "./NetworkLayout";
import { Face, PersonName } from "./People";
import {
  ALLOWED_IMAGE_MIMES,
  formatPresenceStatus,
  MAX_MESSAGE_ATTACHMENT_BYTES,
} from "./presenceUtils";
import { ReportButton } from "./ReportButton";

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
            ? "border-white/30 bg-primary-foreground/10 text-blue-100"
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
      className="mb-1.5 block min-w-[200px] max-w-xs space-y-2 rounded-xl border border-border/80 bg-white p-3 text-left text-foreground shadow-sm transition hover:border-primary/50 hover:shadow"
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
          className="max-h-32 w-full rounded-lg border border-border object-cover"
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

type ConversationThreadProps = {
  conversation: Conversation;
  pinnedCount: number;
  compact?: boolean;
  onDeleted?: (conversationId: number) => void;
  onClose?: () => void;
  onExpandFullPage?: () => void;
};

export function ConversationThread({
  conversation,
  pinnedCount,
  compact = false,
  onDeleted,
  onClose,
  onExpandFullPage,
}: ConversationThreadProps) {
  const { id, api } = useNetwork();
  const cache = useQueryClient();
  const { t, i18n } = useTranslation();

  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<MessageAttachment | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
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
  const history = useMemo(
    () => pages.data?.pages.flat().slice().reverse() || [],
    [pages.data],
  );
  const latest = history[history.length - 1]?.id || 0;
  const latestMineId = useMemo(() => {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].senderId === id) return history[i].id;
    }
    return 0;
  }, [history, id]);

  const scroller = useRef<HTMLDivElement>(null);
  const nearEnd = useRef(true);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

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
    if (!visible || !latest || conversation.unread <= 0 || latest <= lastRead.current) return;
    lastRead.current = latest;
    void api
      .read(conversation.id, latest)
      .then(() => cache.invalidateQueries({ queryKey: ["network", id, "inbox"] }))
      .catch(() => {
        lastRead.current = 0;
      });
  }, [api, cache, id, conversation.id, conversation.unread, latest, visible]);

  const presenceText = formatPresenceStatus(
    conversation.peerOnline,
    conversation.peerLastSeenAt,
    t,
    nowMs,
  );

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

  const canSend = Boolean(
    (draft.trim() || attachment) && conversation.writable && !action.isPending && !uploading,
  );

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

  const toggleLikeMessage = (messageId: number, currentlyLiked: boolean) => {
    if (action.isPending) return;
    action.mutate(() => api.likeMessage(messageId, !currentlyLiked));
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

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const images = Array.from(e.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.toLowerCase().startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
    if (!images.length) return;
    // Preserve accompanying text while sending images through the usual attachment checks.
    if (!e.clipboardData.getData("text/plain")) e.preventDefault();
    void handleUploadAttachment(images, "IMAGE");
  };

  return (
    <>
      <section
        className={cn(
          "flex min-w-0 flex-col bg-white",
          compact
            ? "h-full overflow-hidden rounded-t-xl border border-b-0 border-border shadow-2xl"
            : "rounded-xl border border-border shadow-sm",
        )}
      >
        <header
          className={cn(
            "flex items-center justify-between gap-2 border-b border-border",
            compact ? "px-3.5 py-2.5" : "px-5 py-3.5",
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative shrink-0">
              <Face
                url={conversation.avatarUrl}
                userId={conversation.peerId}
                name={conversation.name}
                size={compact ? "sm" : "md"}
              />
              <span
                aria-hidden="true"
                className={cn(
                  "absolute bottom-0 right-0 rounded-full ring-2 ring-white",
                  compact ? "h-2.5 w-2.5" : "h-3 w-3",
                  conversation.peerOnline ? "bg-emerald-500" : "bg-slate-300",
                )}
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className={cn("min-w-0 truncate", compact && "text-sm")}>
                  <PersonName id={conversation.peerId} name={conversation.name} />
                </h2>
                {conversation.muted && (
                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <span className="inline-flex text-muted-foreground">
                        <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </TooltipTrigger>
                    <TooltipPortal>
                      <TooltipContent side="top" className="px-2 py-1 text-xs">
                        {t("network.chat.mutedBadge")}
                      </TooltipContent>
                    </TooltipPortal>
                  </Tooltip>
                )}
              </div>
              <p
                className={cn(
                  "truncate text-[11px] leading-tight",
                  conversation.peerOnline ? "font-medium text-emerald-600" : "text-muted-foreground",
                )}
              >
                {presenceText}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <ConversationMenu
              conversation={conversation}
              pinnedCount={pinnedCount}
              onDeleted={onDeleted}
            />

            {compact && onExpandFullPage && (
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("network.chat.openFullPage")}
                    onClick={onExpandFullPage}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
                  >
                    <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent side="top" className="px-2 py-1 text-xs">
                    {t("network.chat.openFullPage")}
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>
            )}

            {compact && onClose && (
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("network.chat.closeWindow")}
                    onClick={onClose}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground hover:[&_svg]:text-current"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent side="top" className="px-2 py-1 text-xs">
                    {t("network.chat.closeWindow")}
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>
            )}
          </div>
        </header>

        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            nearEnd.current = el.scrollHeight - el.clientHeight - el.scrollTop < 72;
          }}
          className={cn(
            "space-y-3 overflow-y-auto",
            compact ? "flex-1 p-3.5" : "h-[50vh] min-h-72 p-5",
          )}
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
            const isLatestMine = mine && m.id === latestMineId;
            const seenByPeer = isLatestMine && conversation.peerReadId >= m.id;

            const bubble = (
              <div
                onDoubleClick={() => {
                  if (!m.hidden) toggleLikeMessage(m.id, m.liked);
                }}
                className={cn(
                  "rounded-2xl px-3.5 py-2 shadow-sm transition-transform",
                  !m.hidden && "cursor-pointer select-text",
                  mine
                    ? "rounded-br-md bg-primary text-primary-foreground"
                    : "rounded-bl-md border border-border/60 bg-secondary text-foreground",
                  m.likes > 0 && "mb-2.5",
                )}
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
                        onClick={(e) => {
                          e.stopPropagation();
                          setLightboxImage(att);
                        }}
                        className="mb-1.5 block overflow-hidden rounded-lg border border-black/10 bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                      >
                        <img
                          src={resolveSocialMediaUrl(att.url)}
                          alt={att.fileName}
                          loading="lazy"
                          className={cn(
                            "max-w-full rounded-lg object-cover transition-opacity hover:opacity-95",
                            compact ? "max-h-40" : "max-h-60",
                          )}
                        />
                      </button>
                    )}

                    {att && att.kind === "FILE" && (
                      <a
                        href={resolveSocialMediaUrl(att.url)}
                        target="_blank"
                        rel="noreferrer"
                        download={att.fileName}
                        onClick={(e) => e.stopPropagation()}
                        className={cn(
                          "mb-1.5 flex items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2 text-xs transition-colors",
                          mine
                            ? "border-white/25 bg-primary-foreground/15 text-white hover:bg-primary-foreground/25"
                            : "border-border bg-white text-foreground hover:border-primary/40 hover:bg-primary/5",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText
                            size={15}
                            className={cn("shrink-0", mine ? "text-white" : "text-primary")}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{att.fileName}</p>
                            <p
                              className={cn(
                                "text-[10px]",
                                mine ? "text-blue-100" : "text-muted-foreground",
                              )}
                            >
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
                  className={cn(
                    "mt-1 flex flex-wrap items-center gap-1 text-[11px]",
                    mine ? "text-blue-100/90" : "text-muted-foreground",
                  )}
                >
                  <time dateTime={m.createdAt}>
                    {new Date(m.createdAt).toLocaleString(i18n.language)}
                  </time>
                </div>
              </div>
            );

            return (
              <div key={m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "group/msg flex max-w-[88%] items-center gap-1.5",
                    mine ? "flex-row-reverse" : "flex-row",
                  )}
                >
                  <div className="relative min-w-0">
                    {!m.hidden ? (
                      <Tooltip delayDuration={350}>
                        <TooltipTrigger asChild>{bubble}</TooltipTrigger>
                        <TooltipPortal>
                          <TooltipContent
                            side="top"
                            sideOffset={6}
                            className="z-[60] px-2.5 py-1 text-xs font-medium"
                          >
                            {t("network.chat.doubleClickLikeHint")}
                          </TooltipContent>
                        </TooltipPortal>
                      </Tooltip>
                    ) : (
                      bubble
                    )}

                    {!m.hidden && m.likes > 0 && (
                      <Tooltip delayDuration={150}>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={t("network.like")}
                            aria-pressed={m.liked}
                            onClick={() => toggleLikeMessage(m.id, m.liked)}
                            className={cn(
                              "absolute -bottom-0.5 inline-flex items-center gap-1 rounded-full border border-border bg-white px-1.5 py-0.5 text-[11px] font-semibold text-rose-600 shadow-sm transition hover:scale-105",
                              mine ? "left-2" : "right-2",
                            )}
                          >
                            <Heart className="h-3 w-3 fill-rose-500 text-rose-500" aria-hidden="true" />
                            {m.likes > 1 && <span className="tabular-nums">{m.likes}</span>}
                          </button>
                        </TooltipTrigger>
                        <TooltipPortal>
                          <TooltipContent
                            side="top"
                            sideOffset={4}
                            className="z-[60] px-2 py-1 text-xs font-medium"
                          >
                            {t("network.like")}
                          </TooltipContent>
                        </TooltipPortal>
                      </Tooltip>
                    )}
                  </div>

                  {!mine && !m.hidden && (
                    <ReportButton
                      kind="MESSAGE"
                      targetId={m.id}
                      iconOnly
                      triggerClassName={cn(
                        "h-7 w-7 opacity-45 transition-opacity group-hover/msg:opacity-100 focus-visible:opacity-100",
                        m.likes > 0 && "mb-2.5",
                      )}
                    />
                  )}
                </div>

                {isLatestMine && (
                  <div className="mt-1 flex items-center gap-1 pr-1 text-[11px] text-muted-foreground">
                    {seenByPeer ? (
                      <>
                        <CheckCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span className="font-medium text-primary">{t("network.chat.seen")}</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("network.chat.sent")}</span>
                      </>
                    )}
                  </div>
                )}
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
              "relative space-y-2 border-t border-border bg-secondary/30 transition-colors",
              compact ? "p-2.5" : "p-3.5",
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
                className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs text-primary"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{t("network.uploadingMedia")}</span>
              </div>
            )}

            {attachment && (
              <div className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-white px-2.5 py-2 shadow-sm">
                <div className="flex min-w-0 items-center gap-2">
                  {attachment.kind === "IMAGE" ? (
                    <img
                      src={resolveSocialMediaUrl(attachment.url)}
                      alt={attachment.fileName}
                      className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {attachment.fileName}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatFileSize(attachment.sizeBytes)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t("network.removeAttachment")}
                  onClick={() => setAttachment(null)}
                  className="rounded-full p-1 text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="rounded-xl border border-border bg-white px-2.5 py-1.5 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15">
              <Textarea
                ref={textareaRef}
                rows={compact ? 1 : 2}
                aria-label={t("network.writeMessage")}
                className={cn(
                  "resize-none border-0 bg-transparent px-0.5 py-1 text-sm leading-relaxed shadow-none focus-visible:ring-0",
                  compact ? "min-h-[36px] max-h-24" : "min-h-[48px] max-h-32",
                )}
                value={draft}
                maxLength={4000}
                disabled={action.isPending}
                placeholder={t("network.writeMessage")}
                onChange={(e) => setDraft(e.target.value)}
                onPaste={handlePaste}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    if (canSend) send();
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

              <div className="mt-1 flex items-center justify-between gap-2 border-t border-border/50 pt-1.5">
                <div className="flex items-center gap-0.5">
                  <EmojiPickerPopover
                    disabled={action.isPending}
                    align="start"
                    side="top"
                    onSelect={(emoji) =>
                      insertTextAtCursor(textareaRef.current, draft, setDraft, emoji, 4000)
                    }
                  />

                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t("network.photo")}
                        disabled={action.isPending || uploading || Boolean(attachment)}
                        className="h-8 w-8 shrink-0 rounded-full text-emerald-600 hover:bg-primary/10 hover:text-emerald-600"
                        onClick={() => imageInputRef.current?.click()}
                      >
                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipPortal>
                      <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                        {attachment ? t("network.messageMediaLimits.onlyOne") : t("network.photo")}
                      </TooltipContent>
                    </TooltipPortal>
                  </Tooltip>

                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t("network.file")}
                        disabled={action.isPending || uploading || Boolean(attachment)}
                        className="h-8 w-8 shrink-0 rounded-full text-amber-600 hover:bg-primary/10 hover:text-amber-600"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Paperclip className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipPortal>
                      <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                        {attachment ? t("network.messageMediaLimits.onlyOne") : t("network.file")}
                      </TooltipContent>
                    </TooltipPortal>
                  </Tooltip>
                </div>

                <Tooltip delayDuration={150}>
                  <TooltipTrigger asChild>
                    <Button
                      type="submit"
                      size="icon"
                      aria-label={t("network.send")}
                      disabled={!canSend}
                      className="h-8 w-8 shrink-0 rounded-full"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipPortal>
                    <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                      {t("network.send")}
                    </TooltipContent>
                  </TooltipPortal>
                </Tooltip>
              </div>
            </div>
          </form>
        ) : (
          <div
            role="status"
            className="flex items-center gap-2 border-t border-border bg-secondary/50 px-4 py-3 text-xs text-muted-foreground"
          >
            <Lock size={14} aria-hidden="true" />
            <span>{t("network.readOnly")}</span>
          </div>
        )}
      </section>

      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="z-[80] max-w-4xl border-0 bg-black/95 p-2 text-white">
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
