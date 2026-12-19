import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { EmptyStateMessage } from "@/components/ui/empty-state-icon";
import {
  BriefcaseBusiness,
  CalendarClock,
  Check,
  FileText,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquareOff,
  Paperclip,
  Save,
  Search,
  Send,
  Trash2,
  UploadCloud,
  UsersRound,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  formatFileSize,
  resolveSocialMediaUrl,
  type AttachmentKind,
  type CommentPolicy,
  type Post,
  type PostAttachment,
  type PostVisibility,
  type SavedDraft,
} from "@/api/network";
import { recruiterApi, type RecruiterJobPost } from "@/api/recruiter";
import { useAuth } from "@/context/AuthContext";
import { isRecruiterRole } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { useNetwork, useNetworkAction } from "./hooks";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { insertTextAtCursor } from "./emojiData";
import { Face } from "./People";

const MB = 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * MB;
const MAX_VIDEO_BYTES = 100 * MB;
const MAX_FILE_BYTES = 10 * MB;
const MAX_ATTACHMENTS = 5;
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);

function toDateTimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso.slice(0, 16);
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getMinScheduleLocalValue(): string {
  const next = new Date(Date.now() + 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:${pad(next.getMinutes())}`;
}

function getRecruiterJobStatusKey(job: RecruiterJobPost): "APPROVED" | "PENDING" | "REJECTED" | "HIDDEN" | "EXPIRED" {
  const status = (job.status || "").toUpperCase();
  if (status === "PENDING") return "PENDING";
  if (status === "REJECTED") return "REJECTED";
  if (job.hidden) return "HIDDEN";
  if (job.applicationDeadline) {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (job.applicationDeadline.slice(0, 10) < todayIso) return "EXPIRED";
  }
  return "APPROVED";
}

function inferAttachmentKind(file: File): AttachmentKind {
  if (file.type.startsWith("image/")) return "IMAGE";
  if (file.type.startsWith("video/")) return "VIDEO";
  return "FILE";
}

type ComposerDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingPost?: Post | null;
  initialDraft?: SavedDraft | null;
  initialJobId?: number | null;
  initialFiles?: File[] | null;
  initialPickKind?: AttachmentKind | null;
  onCompleted?: () => void;
};

export function PostComposerDialog({
  open,
  onOpenChange,
  editingPost = null,
  initialDraft = null,
  initialJobId = null,
  initialFiles = null,
  initialPickKind = null,
  onCompleted,
}: ComposerDialogProps) {
  const { t, i18n } = useTranslation();
  const { user, token } = useAuth();
  const { api, id: viewerId } = useNetwork();
  const queryClient = useQueryClient();
  const action = useNetworkAction();

  const isRecruiter = isRecruiterRole(user?.role);
  const isEditing = Boolean(editingPost);
  const displayName = [user?.lastName, user?.firstName].filter(Boolean).join(" ").trim() || user?.email || "";

  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>("PUBLIC");
  const [commentPolicy, setCommentPolicy] = useState<CommentPolicy>("EVERYONE");
  const [attachments, setAttachments] = useState<PostAttachment[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [jobPickerOpen, setJobPickerOpen] = useState(false);
  const [jobSearch, setJobSearch] = useState("");
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [uploadingCount, setUploadingCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [loadedFromDraft, setLoadedFromDraft] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);

  const recruiterJobsQuery = useQuery<RecruiterJobPost[]>({
    queryKey: ["recruiter", "jobs", "composer", user?.id],
    queryFn: () => recruiterApi.listJobs(token!, false),
    enabled: Boolean(open && isRecruiter && token),
  });

  const recruiterJobs = useMemo(() => recruiterJobsQuery.data || [], [recruiterJobsQuery.data]);

  const selectedJob = useMemo(
    () => recruiterJobs.find((j) => Number(j.id) === selectedJobId) || null,
    [recruiterJobs, selectedJobId],
  );

  const filteredJobs = useMemo(() => {
    const q = jobSearch.trim().toLowerCase();
    if (!q) return recruiterJobs;
    return recruiterJobs.filter((j) =>
      [j.title, j.company, j.location, j.type, j.mode]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [recruiterJobs, jobSearch]);

  const uploadFiles = async (files: File[], explicitKind?: AttachmentKind) => {
    if (!files.length) return;
    let totalCount = attachments.length + uploadingCount;
    let showedLimitError = false;

    const accepted: Array<{ file: File; kind: AttachmentKind }> = [];

    for (const file of files) {
      if (totalCount >= MAX_ATTACHMENTS) {
        if (!showedLimitError) {
          toast.error(t("network.mediaLimits.maxTotalAttachments"));
          showedLimitError = true;
        }
        break;
      }
      const kind = explicitKind ?? inferAttachmentKind(file);
      if (kind === "IMAGE") {
        if (file.type && !ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase())) {
          toast.error(t("network.mediaLimits.invalidImageType"));
          continue;
        }
        if (file.size > MAX_IMAGE_BYTES) {
          toast.error(t("network.mediaLimits.imageTooLarge"));
          continue;
        }
      } else if (kind === "VIDEO") {
        if (file.type && !file.type.toLowerCase().startsWith("video/")) {
          toast.error(t("network.mediaLimits.invalidVideoType"));
          continue;
        }
        if (file.size > MAX_VIDEO_BYTES) {
          toast.error(t("network.mediaLimits.videoTooLarge"));
          continue;
        }
      } else {
        if (file.size > MAX_FILE_BYTES) {
          toast.error(t("network.mediaLimits.fileTooLarge"));
          continue;
        }
      }
      totalCount++;
      accepted.push({ file, kind });
    }

    if (!accepted.length) return;

    setUploadingCount((c) => c + accepted.length);
    for (const item of accepted) {
      try {
        const uploaded = await api.uploadMedia(item.file, item.kind);
        setAttachments((prev) => (prev.length < MAX_ATTACHMENTS ? [...prev, uploaded] : prev));
      } catch {
        toast.error(t("network.mediaLimits.uploadFailed"));
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  useEffect(() => {
    if (!open) return;
    if (editingPost) {
      setBody(editingPost.body || "");
      setVisibility(editingPost.visibility || "PUBLIC");
      setCommentPolicy(editingPost.commentPolicy || "EVERYONE");
      setAttachments(editingPost.attachments || []);
      setSelectedJobId(editingPost.jobId ?? null);
      const sched = toDateTimeLocalValue(editingPost.scheduledAt);
      setScheduledAt(sched);
      setScheduleOpen(Boolean(sched));
      setLoadedFromDraft(false);
    } else if (initialDraft) {
      setBody(initialDraft.body || "");
      setVisibility(initialDraft.visibility || "PUBLIC");
      setCommentPolicy(initialDraft.commentPolicy || "EVERYONE");
      setAttachments(initialDraft.attachments || []);
      setSelectedJobId(isRecruiter ? (initialDraft.jobId ?? null) : null);
      const sched = toDateTimeLocalValue(initialDraft.scheduledAt);
      setScheduledAt(sched);
      setScheduleOpen(Boolean(sched));
      setLoadedFromDraft(true);
    } else {
      setBody("");
      setVisibility("PUBLIC");
      setCommentPolicy("EVERYONE");
      setAttachments([]);
      setSelectedJobId(isRecruiter && initialJobId ? initialJobId : null);
      setScheduledAt("");
      setScheduleOpen(false);
      setLoadedFromDraft(false);
    }
    setJobPickerOpen(false);
    setJobSearch("");
    setIsDragging(false);
    dragDepth.current = 0;
  }, [open, editingPost, initialDraft, initialJobId, isRecruiter]);

  useEffect(() => {
    if (!open || !initialFiles?.length) return;
    void uploadFiles(initialFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFiles]);

  useEffect(() => {
    if (!open || !initialPickKind) return;
    const timer = window.setTimeout(() => {
      if (initialPickKind === "IMAGE") imageInputRef.current?.click();
      else if (initialPickKind === "VIDEO") videoInputRef.current?.click();
      else if (initialPickKind === "FILE") fileInputRef.current?.click();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, initialPickKind]);

  const hasContent = Boolean(
    body.trim() || attachments.length > 0 || selectedJobId || editingPost?.hasSharedPost,
  );
  const busy = action.isPending || uploadingCount > 0;

  const validateScheduleIfSet = (): string | null | undefined => {
    if (!scheduleOpen || !scheduledAt.trim()) return null;
    const target = new Date(scheduledAt);
    if (Number.isNaN(target.getTime()) || target.getTime() <= Date.now()) {
      toast.error(t("network.scheduleInvalid"));
      return undefined;
    }
    return scheduledAt.length === 16 ? `${scheduledAt}:00` : scheduledAt;
  };

  const handlePublish = () => {
    if (!hasContent || busy) return;
    const validSchedule = validateScheduleIfSet();
    if (validSchedule === undefined) return;

    action.mutate(async () => {
      if (editingPost) {
        const hadJob = editingPost.sharedJob;
        await api.edit(editingPost.id, {
          body: body.trim(),
          visibility,
          commentPolicy,
          attachments,
          jobId: isRecruiter ? selectedJobId : undefined,
          clearJob: isRecruiter && hadJob && !selectedJobId ? true : undefined,
          scheduledAt: validSchedule ?? "",
        });
      } else {
        await api.create({
          body: body.trim(),
          visibility,
          commentPolicy,
          attachments,
          jobId: isRecruiter ? selectedJobId : null,
          scheduledAt: validSchedule,
          clearDraft: loadedFromDraft,
        });
        if (loadedFromDraft) {
          queryClient.setQueryData<SavedDraft | null>(["network", viewerId, "draft"], null);
        }
        if (validSchedule) {
          toast.success(t("network.scheduledSuccess"));
        }
      }
      onOpenChange(false);
      onCompleted?.();
    });
  };

  const handleSaveDraft = () => {
    if (!hasContent || busy || isEditing) return;
    const schedValue =
      scheduleOpen && scheduledAt.trim()
        ? scheduledAt.length === 16
          ? `${scheduledAt}:00`
          : scheduledAt
        : null;

    action.mutate(async () => {
      const saved = await api.saveDraft({
        body: body.trim(),
        visibility,
        commentPolicy,
        attachments,
        jobId: isRecruiter ? selectedJobId : null,
        scheduledAt: schedValue,
      });
      queryClient.setQueryData<SavedDraft | null>(["network", viewerId, "draft"], saved);
      toast.success(t("network.draftSaved"));
      onOpenChange(false);
      onCompleted?.();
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
    if (dropped.length) void uploadFiles(dropped);
  };

  const imageAttachments = attachments.filter((a) => a.kind === "IMAGE");
  const videoAttachments = attachments.filter((a) => a.kind === "VIDEO");
  const fileAttachments = attachments.filter((a) => a.kind === "FILE");
  const atAttachmentLimit = attachments.length + uploadingCount >= MAX_ATTACHMENTS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[90vh] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:rounded-2xl sm:p-0"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle className="text-lg font-bold text-foreground">
            {isEditing ? t("network.editPostTitle") : t("network.compose")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("network.writePost")}</DialogDescription>
        </DialogHeader>

        {/* Top Bar: Author + Visibility & Comment Policy */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-secondary/30 px-6 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Face url={user?.avatarUrl} size="sm" />
            <span className="truncate text-sm font-semibold text-foreground">{displayName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                {t("network.visibilityLabel")}:
              </span>
              <Select value={visibility} onValueChange={(v) => setVisibility(v as PostVisibility)}>
                <SelectTrigger className="h-8 w-auto min-w-[132px] gap-1.5 rounded-full border-border bg-white px-3 text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PUBLIC">
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{t("network.visibility.PUBLIC")}</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="CONNECTIONS">
                    <span className="inline-flex items-center gap-1.5">
                      <UsersRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{t("network.visibility.CONNECTIONS")}</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="ONLY_ME">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{t("network.visibility.ONLY_ME")}</span>
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">
                {t("network.commentPolicyLabel")}:
              </span>
              <Select value={commentPolicy} onValueChange={(v) => setCommentPolicy(v as CommentPolicy)}>
                <SelectTrigger className="h-8 w-auto min-w-[138px] gap-1.5 rounded-full border-border bg-white px-3 text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EVERYONE">
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{t("network.commentPolicy.EVERYONE")}</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="CONNECTIONS">
                    <span className="inline-flex items-center gap-1.5">
                      <UsersRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{t("network.commentPolicy.CONNECTIONS")}</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="DISABLED">
                    <span className="inline-flex items-center gap-1.5">
                      <MessageSquareOff className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span>{t("network.commentPolicy.DISABLED")}</span>
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Scrollable Content + Drag & Drop Area */}
        <div className="relative flex-1 space-y-4 overflow-y-auto px-6 py-4">
          {isDragging && (
            <div className="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-primary/10 backdrop-blur-[2px]">
              <UploadCloud className="h-10 w-10 text-primary" aria-hidden="true" />
              <p className="text-sm font-semibold text-primary">{t("network.dropActiveHint")}</p>
            </div>
          )}

          <Textarea
            ref={textareaRef}
            aria-label={t("network.writePost")}
            value={body}
            autoFocus
            maxLength={4000}
            placeholder={t("network.writePost")}
            className="min-h-32 resize-y border-0 bg-transparent p-0 text-[15px] leading-relaxed shadow-none focus-visible:ring-0"
            onChange={(e) => setBody(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <UploadCloud className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden="true" />
              <span>{t("network.dropMediaHint")}</span>
            </p>
            <div className="flex items-center gap-2">
              {attachments.length > 0 && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {attachments.length}/{MAX_ATTACHMENTS}
                </span>
              )}
              <EmojiPickerPopover
                inDialog
                showLabel
                disabled={busy}
                align="end"
                side="bottom"
                onSelect={(emoji) => insertTextAtCursor(textareaRef.current, body, setBody, emoji, 4000)}
              />
            </div>
          </div>

          {uploadingCount > 0 && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-sm text-primary"
            >
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{t("network.uploadingMedia")}</span>
            </div>
          )}

          {/* Image Previews */}
          {imageAttachments.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {imageAttachments.map((att) => (
                <div
                  key={att.url}
                  className="group relative overflow-hidden rounded-xl border border-border bg-secondary/40"
                >
                  <img
                    src={resolveSocialMediaUrl(att.url)}
                    alt={att.fileName}
                    className="h-32 w-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label={t("network.removeAttachment")}
                    onClick={() => setAttachments((prev) => prev.filter((item) => item.url !== att.url))}
                    className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900/75 text-white transition hover:bg-destructive"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Video Previews */}
          {videoAttachments.length > 0 && (
            <div className="space-y-2">
              {videoAttachments.map((vid) => (
                <div key={vid.url} className="relative overflow-hidden rounded-xl border border-border bg-black">
                  <video
                    src={resolveSocialMediaUrl(vid.url)}
                    controls
                    preload="metadata"
                    className="max-h-64 w-full"
                  />
                  <button
                    type="button"
                    aria-label={t("network.removeAttachment")}
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.url !== vid.url))
                    }
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/80 text-white transition hover:bg-destructive"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* File Attachment Chips */}
          {fileAttachments.length > 0 && (
            <div className="space-y-2">
              {fileAttachments.map((att) => (
                <div
                  key={att.url}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FileText className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate font-medium text-foreground">{att.fileName}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatFileSize(att.sizeBytes)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={t("network.removeAttachment")}
                    onClick={() => setAttachments((prev) => prev.filter((item) => item.url !== att.url))}
                    className="rounded-full p-1 text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Selected Job Preview */}
          {isRecruiter && selectedJobId && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-sm">
                  <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-primary">
                    {selectedJob?.title || editingPost?.jobTitle || `#${selectedJobId}`}
                  </p>
                  {(selectedJob?.company || selectedJob?.location || editingPost?.company) && (
                    <p className="truncate text-xs text-muted-foreground">
                      {[selectedJob?.company || editingPost?.company, selectedJob?.location]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                aria-label={t("network.detach")}
                onClick={() => setSelectedJobId(null)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}

          {/* Recruiter Job Picker Panel */}
          {isRecruiter && jobPickerOpen && (
            <div className="space-y-3 rounded-xl border border-border bg-secondary/30 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">{t("network.jobPickerTitle")}</h3>
                <button
                  type="button"
                  onClick={() => setJobPickerOpen(false)}
                  className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder={t("network.jobPickerSearch")}
                  className="h-9 bg-white pl-9 text-sm"
                />
              </div>

              {recruiterJobsQuery.isLoading ? (
                <p className="py-4 text-center text-xs text-muted-foreground">{t("network.loading")}</p>
              ) : filteredJobs.length === 0 ? (
                <EmptyStateMessage className="py-4 text-xs">
                  {t("network.jobPickerEmpty")}
                </EmptyStateMessage>
              ) : (
                <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {filteredJobs.map((job) => {
                    const statusKey = getRecruiterJobStatusKey(job);
                    const selectable = statusKey === "APPROVED";
                    const active = selectedJobId === Number(job.id);
                    return (
                      <button
                        key={job.id}
                        type="button"
                        disabled={!selectable}
                        title={selectable ? undefined : t("network.jobPickerOnlyApproved")}
                        onClick={() => {
                          setSelectedJobId(active ? null : Number(job.id));
                          setJobPickerOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                          active
                            ? "border-primary bg-primary/10"
                            : selectable
                              ? "border-border bg-white hover:border-primary/40 hover:bg-primary/5"
                              : "cursor-not-allowed border-border/60 bg-slate-50 opacity-65",
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {job.title || `#${job.id}`}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {[job.company, job.location, job.type].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[11px]",
                              statusKey === "APPROVED"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : statusKey === "PENDING"
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-slate-200 bg-slate-100 text-slate-600",
                            )}
                          >
                            {t(`network.jobStatus.${statusKey}`)}
                          </Badge>
                          {active && <Check className="h-4 w-4 text-primary" aria-hidden="true" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">{t("network.jobPickerOnlyApproved")}</p>
            </div>
          )}

          {/* Schedule Date-Time Panel */}
          {scheduleOpen && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                <label className="text-xs font-semibold text-foreground" htmlFor="post-schedule-input">
                  {t("network.scheduleTitle")}
                </label>
                <Input
                  id="post-schedule-input"
                  type="datetime-local"
                  value={scheduledAt}
                  min={getMinScheduleLocalValue()}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="h-8 w-auto bg-white text-xs"
                />
              </div>
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("network.scheduleClear")}
                    className="rounded-full p-1 text-muted-foreground transition hover:bg-destructive hover:text-destructive-foreground"
                    onClick={() => {
                      setScheduledAt("");
                      setScheduleOpen(false);
                    }}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent side="top" className="z-[70] px-2.5 py-1 text-xs font-medium">
                    {t("network.scheduleClear")}
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>
            </div>
          )}

          {/* Hidden File Inputs */}
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              void uploadFiles(files, "IMAGE");
            }}
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              void uploadFiles(files, "VIDEO");
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              void uploadFiles(files, "FILE");
            }}
          />
        </div>

        {/* Bottom Footer: Media + Job (Left) & Draft + Schedule + Publish (Right) */}
        <DialogFooter className="flex flex-col gap-2.5 border-t border-border bg-white px-5 py-3.5 sm:space-x-0 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1 md:flex-nowrap">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy || atAttachmentLimit}
              title={atAttachmentLimit ? t("network.mediaLimits.maxTotalAttachments") : undefined}
              className="h-9 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2 text-slate-700 hover:bg-primary/10 hover:text-primary"
              onClick={() => imageInputRef.current?.click()}
            >
              <ImageIcon className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>{t("network.photo")}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy || atAttachmentLimit}
              title={atAttachmentLimit ? t("network.mediaLimits.maxTotalAttachments") : undefined}
              className="h-9 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2 text-slate-700 hover:bg-primary/10 hover:text-primary"
              onClick={() => videoInputRef.current?.click()}
            >
              <Video className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{t("network.video")}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy || atAttachmentLimit}
              title={atAttachmentLimit ? t("network.mediaLimits.maxTotalAttachments") : undefined}
              className="h-9 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2 text-slate-700 hover:bg-primary/10 hover:text-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Paperclip className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>{t("network.file")}</span>
            </Button>
            {isRecruiter && (
              <Button
                type="button"
                size="sm"
                variant={jobPickerOpen || selectedJobId ? "secondary" : "ghost"}
                disabled={busy}
                className="h-9 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2 text-slate-700 hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
                onClick={() => setJobPickerOpen((prev) => !prev)}
              >
                <BriefcaseBusiness className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{t("network.attach")}</span>
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 md:shrink-0 md:flex-nowrap">
            {!isEditing && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!hasContent || busy}
                className="h-9 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2.5"
                onClick={handleSaveDraft}
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("network.saveDraft")}</span>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant={scheduleOpen ? "secondary" : "outline"}
              disabled={busy}
              className={cn(
                "h-9 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2.5",
                scheduleOpen && "border-primary/40 text-primary",
              )}
              onClick={() => {
                if (scheduleOpen) {
                  setScheduledAt("");
                  setScheduleOpen(false);
                } else {
                  setScheduleOpen(true);
                  if (!scheduledAt) setScheduledAt(getMinScheduleLocalValue());
                }
              }}
            >
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("network.scheduleAction")}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!hasContent || busy}
              className="h-9 w-auto shrink-0 gap-1.5 whitespace-nowrap px-3.5"
              onClick={handlePublish}
            >
              {scheduleOpen && scheduledAt ? (
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isEditing
                  ? t("network.saveChanges")
                  : scheduleOpen && scheduledAt
                    ? t("network.schedule")
                    : t("network.publish")}
              </span>
            </Button>
          </div>
        </DialogFooter>

        {/* Accessible timestamp formatting reference when editing scheduled post */}
        {editingPost?.scheduledAt && (
          <span className="sr-only">
            {new Date(editingPost.scheduledAt).toLocaleString(i18n.language)}
          </span>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DraftPromptDialog({
  open,
  draft,
  busy,
  onUse,
  onDelete,
  onOpenChange,
}: {
  open: boolean;
  draft: SavedDraft | null;
  busy: boolean;
  onUse: () => void;
  onDelete: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  const { t, i18n } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground">
            {t("network.draftPromptTitle")}
          </DialogTitle>
          <DialogDescription>{t("network.draftPromptDescription")}</DialogDescription>
        </DialogHeader>

        {draft && (
          <div className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3.5 text-sm">
            {draft.body && (
              <p className="line-clamp-3 whitespace-pre-wrap break-words text-foreground">
                {draft.body}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {draft.attachments?.length > 0 && (
                <Badge variant="secondary">
                  {t("network.draftAttachmentCount", { count: draft.attachments.length })}
                </Badge>
              )}
              {draft.jobId && <Badge variant="secondary">{t("network.draftHasJob")}</Badge>}
              {draft.updatedAt && (
                <span>
                  {t("network.draftUpdatedAt", {
                    time: new Date(draft.updatedAt).toLocaleString(i18n.language),
                  })}
                </span>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="flex flex-row justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            className="w-auto gap-1.5 px-4 hover:border-destructive hover:bg-destructive hover:text-white"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{t("network.draftDelete")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={busy}
            className="w-auto gap-1.5 px-4"
            onClick={onUse}
          >
            <span>{t("network.draftUse")}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
