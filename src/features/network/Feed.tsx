import { BackButton } from "@/components/ui/back-button";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Bookmark,
  BriefcaseBusiness,
  CalendarClock,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  History,
  Image as ImageIcon,
  Lock,
  MessageCircle,
  MessageSquareOff,
  Paperclip,
  Pencil,
  Send,
  Share2,
  Trash2,
  UploadCloud,
  User as UserIcon,
  UsersRound,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import {
  formatFileSize,
  resolveSocialMediaUrl,
  type AttachmentKind,
  type Post,
  type PostAttachment,
  type PostVisibility,
  type SavedDraft,
  type SharedPost,
} from "@/api/network";
import { useAuth } from "@/context/AuthContext";
import { isRecruiterRole } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { CommentSection } from "./CommentSection";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { ConfirmActionDialog, More, Notice } from "./NetworkLayout";
import { Face, PersonName } from "./People";
import { DraftPromptDialog, PostComposerDialog } from "./PostComposerDialog";
import { PostEditHistoryDialog } from "./PostEditHistoryDialog";
import { ReportButton } from "./ReportButton";
import { SharePostDialog } from "./SharePostDialog";

function VisibilityBadge({ visibility }: { visibility: PostVisibility }) {
  const { t } = useTranslation();
  const Icon =
    visibility === "ONLY_ME" ? Lock : visibility === "CONNECTIONS" ? UsersRound : Globe;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Icon size={12} aria-hidden="true" />
      <span>{t(`network.visibility.${visibility}`)}</span>
    </span>
  );
}

function QuickComposer({ initialJobId, onConsumedJob }: { initialJobId?: number; onConsumedJob: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { api, id: viewerId } = useNetwork();
  const queryClient = useQueryClient();
  const action = useNetworkAction();

  const isRecruiter = isRecruiterRole(user?.role);
  const displayName = [user?.lastName, user?.firstName].filter(Boolean).join(" ").trim() || user?.email || "";

  const draftQuery = useQuery<SavedDraft | null>({
    queryKey: ["network", viewerId, "draft"],
    queryFn: () => api.getDraft(),
    enabled: viewerId > 0,
  });

  const [composerOpen, setComposerOpen] = useState(false);
  const [draftPromptOpen, setDraftPromptOpen] = useState(false);
  const [activeDraft, setActiveDraft] = useState<SavedDraft | null>(null);
  const [pendingPickKind, setPendingPickKind] = useState<AttachmentKind | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[] | null>(null);
  const [pendingJobId, setPendingJobId] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepth = useRef(0);

  useEffect(() => {
    if (!initialJobId || !isRecruiter) return;
    setActiveDraft(null);
    setPendingPickKind(null);
    setPendingFiles(null);
    setPendingJobId(initialJobId);
    setComposerOpen(true);
  }, [initialJobId, isRecruiter]);

  const openComposerFlow = async (opts?: { pickKind?: AttachmentKind; files?: File[] }) => {
    const pickKind = opts?.pickKind ?? null;
    const files = opts?.files ?? null;

    let savedDraft: SavedDraft | null = draftQuery.data ?? null;
    if (draftQuery.isPending || draftQuery.isFetching) {
      try {
        savedDraft = (await draftQuery.refetch()).data ?? null;
      } catch {
        savedDraft = null;
      }
    }

    setPendingPickKind(pickKind);
    setPendingFiles(files);
    setPendingJobId(null);

    if (savedDraft) {
      setActiveDraft(savedDraft);
      setDraftPromptOpen(true);
      return;
    }

    setActiveDraft(null);
    setComposerOpen(true);
  };

  const handleUseDraft = () => {
    setDraftPromptOpen(false);
    setComposerOpen(true);
  };

  const handleDeleteDraft = () => {
    action.mutate(async () => {
      await api.deleteDraft();
      queryClient.setQueryData<SavedDraft | null>(["network", viewerId, "draft"], null);
      toast.success(t("network.draftDeleted"));
      setActiveDraft(null);
      setDraftPromptOpen(false);
      setComposerOpen(true);
    });
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current += 1;
    if (e.dataTransfer.types.includes("Files")) setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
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
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length) void openComposerFlow({ files: dropped });
  };

  return (
    <>
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative space-y-3 rounded-xl border bg-white p-5 shadow-sm transition-colors",
          isDragging ? "border-2 border-dashed border-primary bg-primary/5" : "border-border",
        )}
      >
        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-xl bg-primary/10 backdrop-blur-[1px]">
            <UploadCloud className="h-6 w-6 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-primary">{t("network.dropActiveHint")}</span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <Face url={user?.avatarUrl} userId={viewerId} name={displayName} />
          <button
            type="button"
            onClick={() => void openComposerFlow()}
            className="flex-1 rounded-full border border-border bg-secondary/60 px-4 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t("network.quickComposePrompt")}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-3">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-9 w-full gap-1.5 text-slate-700 hover:bg-primary/10 hover:text-primary"
            onClick={() => void openComposerFlow({ pickKind: "IMAGE" })}
          >
            <ImageIcon size={17} className="text-emerald-600" aria-hidden="true" />
            <span>{t("network.photo")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-9 w-full gap-1.5 text-slate-700 hover:bg-primary/10 hover:text-primary"
            onClick={() => void openComposerFlow({ pickKind: "VIDEO" })}
          >
            <Video size={17} className="text-red-600" aria-hidden="true" />
            <span>{t("network.video")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-9 w-full gap-1.5 text-slate-700 hover:bg-primary/10 hover:text-primary"
            onClick={() => void openComposerFlow({ pickKind: "FILE" })}
          >
            <Paperclip size={17} className="text-amber-600" aria-hidden="true" />
            <span>{t("network.file")}</span>
          </Button>
        </div>
      </div>

      <DraftPromptDialog
        open={draftPromptOpen}
        draft={activeDraft}
        busy={action.isPending}
        onUse={handleUseDraft}
        onDelete={handleDeleteDraft}
        onOpenChange={(open) => {
          setDraftPromptOpen(open);
          if (!open) {
            setPendingPickKind(null);
            setPendingFiles(null);
          }
        }}
      />

      <PostComposerDialog
        open={composerOpen}
        onOpenChange={(open) => {
          setComposerOpen(open);
          if (!open) {
            setPendingPickKind(null);
            setPendingFiles(null);
            if (initialJobId) onConsumedJob();
          }
        }}
        initialDraft={activeDraft}
        initialJobId={pendingJobId}
        initialFiles={pendingFiles}
        initialPickKind={pendingPickKind}
        onCompleted={() => {
          setActiveDraft(null);
          setPendingPickKind(null);
          setPendingFiles(null);
          setPendingJobId(null);
          if (initialJobId) onConsumedJob();
        }}
      />
    </>
  );
}

function PostMediaGallery({ attachments }: { attachments: PostAttachment[] }) {
  const { t } = useTranslation();
  const [lightboxImage, setLightboxImage] = useState<PostAttachment | null>(null);

  if (!attachments || attachments.length === 0) return null;

  const images = attachments.filter((a) => a.kind === "IMAGE");
  const videos = attachments.filter((a) => a.kind === "VIDEO");
  const files = attachments.filter((a) => a.kind === "FILE");

  return (
    <div className="space-y-3">
      {images.length > 0 && (
        <div
          className={cn(
            "grid gap-2",
            images.length === 1
              ? "grid-cols-1"
              : images.length === 2
                ? "grid-cols-2"
                : "grid-cols-2 sm:grid-cols-3",
          )}
        >
          {images.map((img) => {
            const src = resolveSocialMediaUrl(img.url);
            return (
              <button
                key={img.id ?? img.url}
                type="button"
                onClick={() => setLightboxImage(img)}
                className="group overflow-hidden rounded-xl border border-border bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img
                  src={src}
                  alt={img.fileName}
                  loading="lazy"
                  className={cn(
                    "w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]",
                    images.length === 1 ? "max-h-[460px]" : "h-52",
                  )}
                />
              </button>
            );
          })}
        </div>
      )}

      {videos.map((vid) => (
        <div
          key={vid.id ?? vid.url}
          className="overflow-hidden rounded-xl border border-border bg-black"
        >
          <video
            src={resolveSocialMediaUrl(vid.url)}
            controls
            preload="metadata"
            className="max-h-[480px] w-full"
          />
        </div>
      ))}

      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((file) => (
            <a
              key={file.id ?? file.url}
              href={resolveSocialMediaUrl(file.url)}
              target="_blank"
              rel="noreferrer"
              download={file.fileName}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-sm">
                  <FileText size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{file.fileName}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(file.sizeBytes)}</p>
                </div>
              </div>
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <span
                    aria-label={t("network.downloadFile")}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
                  >
                    <Download size={16} aria-hidden="true" />
                  </span>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                    {t("network.downloadFile")}
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>
            </a>
          ))}
        </div>
      )}

      <Dialog open={Boolean(lightboxImage)} onOpenChange={(open) => !open && setLightboxImage(null)}>
        <DialogContent className="max-w-4xl border-0 bg-black/95 p-2 text-white">
          <DialogTitle className="sr-only">{lightboxImage?.fileName || t("network.photo")}</DialogTitle>
          <DialogDescription className="sr-only">{lightboxImage?.fileName}</DialogDescription>
          {lightboxImage && (
            <img
              src={resolveSocialMediaUrl(lightboxImage.url)}
              alt={lightboxImage.fileName}
              className="max-h-[82vh] w-full rounded-lg object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SharedPostEmbed({ sharedPost }: { sharedPost?: SharedPost | null }) {
  const { t, i18n } = useTranslation();

  if (!sharedPost) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-secondary/40 px-4 py-3.5 text-sm text-muted-foreground">
        {t("network.sharedPostUnavailable")}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <Face url={sharedPost.avatarUrl} userId={sharedPost.authorId} name={sharedPost.name} size="sm" />
          <div className="min-w-0">
            <PersonName id={sharedPost.authorId} name={sharedPost.name} />
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <time dateTime={sharedPost.createdAt}>
                {new Date(sharedPost.createdAt).toLocaleString(i18n.language)}
              </time>
              <span aria-hidden="true">·</span>
              <VisibilityBadge visibility={sharedPost.visibility || "PUBLIC"} />
            </div>
          </div>
        </div>
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <Link
              to={`/feed?post=${sharedPost.id}`}
              aria-label={t("network.viewOriginalPost")}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ExternalLink size={16} aria-hidden="true" />
            </Link>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
              {t("network.viewOriginalPost")}
            </TooltipContent>
          </TooltipPortal>
        </Tooltip>
      </div>

      {sharedPost.body && (
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
          {sharedPost.body}
        </p>
      )}

      <PostMediaGallery attachments={sharedPost.attachments || []} />

      {sharedPost.sharedJob && (
        <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-sm">
            <BriefcaseBusiness size={16} aria-hidden="true" />
          </span>
          {sharedPost.jobId ? (
            <Link
              to={`/jobs/${sharedPost.jobId}`}
              className="min-w-0 text-sm font-semibold text-primary hover:underline"
            >
              <span>{sharedPost.jobTitle}</span>
              {sharedPost.company && (
                <span className="font-normal text-muted-foreground"> · {sharedPost.company}</span>
              )}
            </Link>
          ) : (
            <span className="text-sm text-muted-foreground">{t("network.closedJob")}</span>
          )}
        </div>
      )}
    </div>
  );
}

export function FeedCard({ post }: { post: Post }) {
  const { t, i18n } = useTranslation();
  const { api, id } = useNetwork();
  const [editOpen, setEditOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [comments, setComments] = useState(false);
  const action = useNetworkAction();

  const isFutureScheduled = Boolean(
    post.scheduledAt && new Date(post.scheduledAt).getTime() > Date.now(),
  );
  const isEdited = !isFutureScheduled && ((post.editCount ?? 0) > 0 || Boolean(post.editedAt));
  const canShare = !isFutureScheduled && (!post.hasSharedPost || Boolean(post.sharedPost));

  return (
    <>
      <article className="space-y-4 rounded-xl border border-border bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
        {isFutureScheduled && post.scheduledAt && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-primary">
              <CalendarClock size={15} aria-hidden="true" />
              <span>
                {t("network.scheduledFor", {
                  time: new Date(post.scheduledAt).toLocaleString(i18n.language),
                })}
              </span>
            </span>
            {id === post.authorId && (
              <Button
                type="button"
                size="sm"
                className="h-7 w-auto gap-1 px-3 text-xs"
                disabled={action.isPending}
                onClick={() =>
                  action.mutate(async () => {
                    await api.publishNow(post.id);
                    toast.success(t("network.publishedNow"));
                  })
                }
              >
                <Send size={13} aria-hidden="true" />
                <span>{t("network.publishNow")}</span>
              </Button>
            )}
          </div>
        )}

        <header className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <Face url={post.avatarUrl} userId={post.authorId} name={post.name} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <PersonName id={post.authorId} name={post.name} />
                {post.hasSharedPost && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Share2 size={12} aria-hidden="true" className="text-primary" />
                    <span>{t("network.sharedPostLabel")}</span>
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <time dateTime={post.scheduledAt || post.createdAt}>
                  {new Date(post.scheduledAt || post.createdAt).toLocaleString(i18n.language)}
                </time>
                <span aria-hidden="true">·</span>
                <VisibilityBadge visibility={post.visibility || "PUBLIC"} />
                {isEdited && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Tooltip delayDuration={150}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setHistoryOpen(true)}
                          className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <History size={12} aria-hidden="true" />
                          <span>{t("network.edited")}</span>
                        </button>
                      </TooltipTrigger>
                      <TooltipPortal>
                        <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                          {t("network.editHistory.viewTooltip")}
                        </TooltipContent>
                      </TooltipPortal>
                    </Tooltip>
                  </>
                )}
              </div>
            </div>
          </div>

          {!isFutureScheduled && (
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  disabled={action.isPending}
                  aria-pressed={post.saved}
                  aria-label={t(post.saved ? "network.unsavePost" : "network.savePost")}
                  onClick={() =>
                    action.mutate(async () => {
                      const nextSaved = !post.saved;
                      await api.savePost(post.id, nextSaved);
                      toast.success(t(nextSaved ? "network.postSaved" : "network.postUnsaved"));
                    })
                  }
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    post.saved ? "bg-primary/10 text-primary" : "text-muted-foreground",
                  )}
                >
                  <Bookmark
                    size={18}
                    aria-hidden="true"
                    className={post.saved ? "fill-current" : ""}
                  />
                </button>
              </TooltipTrigger>
              <TooltipPortal>
                <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                  {t(post.saved ? "network.unsavePost" : "network.savePost")}
                </TooltipContent>
              </TooltipPortal>
            </Tooltip>
          )}
        </header>

        {post.body && (
          <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground">
            {post.body}
          </p>
        )}

        <PostMediaGallery attachments={post.attachments || []} />

        {post.hasSharedPost && <SharedPostEmbed sharedPost={post.sharedPost} />}

        {post.sharedJob && (
          <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-sm">
              <BriefcaseBusiness size={18} aria-hidden="true" />
            </span>
            {post.jobId ? (
              <Link
                to={`/jobs/${post.jobId}`}
                className="min-w-0 text-sm font-semibold text-primary hover:underline"
              >
                <span>{post.jobTitle}</span>
                {post.company && (
                  <span className="font-normal text-muted-foreground"> · {post.company}</span>
                )}
              </Link>
            ) : (
              <span className="text-sm text-muted-foreground">{t("network.closedJob")}</span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
          {!isFutureScheduled && (
            <>
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t("network.like")}
                    className={cn(
                      "h-9 w-auto gap-1.5 rounded-full px-2.5 text-muted-foreground transition-colors",
                      post.liked && "text-primary",
                    )}
                    disabled={action.isPending}
                    aria-pressed={post.liked}
                    onClick={() => action.mutate(() => api.like(post.id, !post.liked))}
                  >
                    <Heart
                      size={18}
                      aria-hidden="true"
                      className={post.liked ? "fill-current" : ""}
                    />
                    <span className="text-xs font-medium tabular-nums">{post.likes}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                    {t("network.like")}
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>

              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={t("network.comments")}
                    className={cn(
                      "h-9 w-auto gap-1.5 rounded-full px-2.5 text-muted-foreground transition-colors",
                      comments && "bg-primary/10 text-primary",
                    )}
                    aria-expanded={comments}
                    onClick={() => setComments(!comments)}
                  >
                    {post.commentPolicy === "DISABLED" ? (
                      <MessageSquareOff size={18} aria-hidden="true" />
                    ) : (
                      <MessageCircle size={18} aria-hidden="true" />
                    )}
                    <span className="text-xs font-medium tabular-nums">{post.comments}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                    {t("network.comments")}
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>

              {canShare && (
                <Tooltip delayDuration={150}>
                  <TooltipTrigger asChild>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={t("network.share")}
                      className="h-9 w-auto gap-1.5 rounded-full px-2.5 text-muted-foreground transition-colors"
                      disabled={action.isPending}
                      onClick={() => setShareOpen(true)}
                    >
                      <Share2 size={17} aria-hidden="true" />
                      {post.shares > 0 && (
                        <span className="text-xs font-medium tabular-nums">{post.shares}</span>
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipPortal>
                    <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                      {t("network.share")}
                    </TooltipContent>
                  </TooltipPortal>
                </Tooltip>
              )}
            </>
          )}

          <div className="ml-auto flex items-center gap-1">
            {id === post.authorId ? (
              <>
                <Tooltip delayDuration={150}>
                  <TooltipTrigger asChild>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t("network.edit")}
                      className="h-9 w-9 shrink-0 rounded-full text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                      onClick={() => setEditOpen(true)}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipPortal>
                    <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                      {t("network.edit")}
                    </TooltipContent>
                  </TooltipPortal>
                </Tooltip>

                <ConfirmActionDialog
                  title={t("network.confirmDeleteTitle")}
                  description={t("network.confirmDelete")}
                  confirmLabel={t("network.delete")}
                  triggerTooltip={t("network.delete")}
                  destructive
                  busy={action.isPending}
                  onConfirm={() => action.mutate(() => api.remove(post.id))}
                  trigger={
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t("network.delete")}
                      className="h-9 w-9 shrink-0 rounded-full text-muted-foreground transition-colors hover:bg-destructive hover:text-white"
                      disabled={action.isPending}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  }
                />
              </>
            ) : (
              <ReportButton kind="POST" targetId={post.id} iconOnly />
            )}
          </div>
        </div>

        {!isFutureScheduled && comments && <CommentSection post={post} />}
      </article>

      {editOpen && (
        <PostComposerDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          editingPost={post}
        />
      )}

      {shareOpen && (
        <SharePostDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          post={post}
        />
      )}

      {historyOpen && (
        <PostEditHistoryDialog
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          post={post}
        />
      )}
    </>
  );
}

export function Feed() {
  const { t } = useTranslation();
  const { id, api } = useNetwork();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState<"discover" | "connections" | "mine" | "saved" | "scheduled">("discover");
  const postId = Number(params.get("post"));
  const jobParam = Number(params.get("job"));
  const initialJobId = Number.isSafeInteger(jobParam) && jobParam > 0 ? jobParam : undefined;

  const pagedScope = scope === "scheduled" ? "discover" : scope;
  const pages = useNetworkPages(
    ["feed", pagedScope],
    (before) => api.posts(pagedScope, before),
    !postId && scope !== "scheduled",
  );
  const scheduledQuery = useQuery({
    queryKey: ["network", id, "scheduled-posts"],
    queryFn: () => api.posts("scheduled"),
    enabled: !postId && id > 0,
  });
  const single = useQuery({
    queryKey: ["network", id, "post", postId],
    queryFn: () => api.post(postId),
    enabled: postId > 0,
  });

  const scheduledPosts = scheduledQuery.data || [];
  const posts = postId
    ? single.data
      ? [single.data]
      : []
    : scope === "scheduled"
      ? scheduledPosts
      : pages.data?.pages.flat() || [];

  const isLoading = postId
    ? single.isLoading
    : scope === "scheduled"
      ? scheduledQuery.isLoading
      : pages.isLoading;
  const isError = postId
    ? single.isError
    : scope === "scheduled"
      ? scheduledQuery.isError
      : pages.isError;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <QuickComposer initialJobId={initialJobId} onConsumedJob={() => setParams({})} />

      {postId ? (
        <BackButton onClick={() => setParams({})} label={t("network.allPosts")} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "discover", Icon: Compass, label: t("network.discover") },
              { key: "connections", Icon: UsersRound, label: t("network.connections") },
              { key: "mine", Icon: UserIcon, label: t("network.myFeedTab") },
              { key: "saved", Icon: Bookmark, label: t("network.savedTab") },
              {
                key: "scheduled",
                Icon: CalendarClock,
                label:
                  scheduledPosts.length > 0
                    ? `${t("network.scheduledTab")} (${scheduledPosts.length})`
                    : t("network.scheduledTab"),
              },
            ] as const
          ).map(({ key, Icon, label }) => (
            <Button
              key={key}
              variant={key === scope ? "default" : "outline"}
              size="sm"
              className="group w-auto flex-auto justify-center gap-1.5 whitespace-nowrap px-3.5"
              aria-pressed={key === scope}
              onClick={() => setScope(key)}
            >
              <Icon size={15} className={key === scope ? "text-white" : "text-primary group-hover:text-white"} aria-hidden="true" />
              <span>{label}</span>
            </Button>
          ))}
        </div>
      )}

      {isLoading ? (
        <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
          {t("network.loading")}
        </p>
      ) : isError ? (
        <Notice />
      ) : !posts.length ? (
        scope === "scheduled" ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm">
            {t("network.scheduledEmpty")}
          </p>
        ) : scope === "mine" ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm">
            {t("network.myFeedEmpty")}
          </p>
        ) : scope === "saved" ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm">
            {t("network.savedEmpty")}
          </p>
        ) : (
          <Notice empty />
        )
      ) : null}

      {posts.map((p) => (
        <FeedCard key={p.id} post={p} />
      ))}

      {!postId && scope !== "scheduled" && (
        <More
          show={pages.hasNextPage}
          busy={pages.isFetchingNextPage}
          onClick={() => void pages.fetchNextPage()}
        />
      )}
    </div>
  );
}
