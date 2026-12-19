import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { EmptyStateIcon } from "@/components/ui/empty-state-icon";
import {
  BriefcaseBusiness,
  Check,
  FileText,
  Globe,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquare,
  MessageSquareOff,
  Search,
  Send,
  Share2,
  UsersRound,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import {
  resolveSocialMediaUrl,
  type CommentPolicy,
  type Person,
  type Post,
  type PostVisibility,
  type SharedPost,
} from "@/api/network";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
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
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { insertTextAtCursor } from "./emojiData";
import { useNetwork, useNetworkAction } from "./hooks";
import { Face } from "./People";

type SharePostDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post: Post;
};

type ShareMode = "feed" | "message";

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback.
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function SharePostDialog({ open, onOpenChange, post }: SharePostDialogProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { id: viewerId, api } = useNetwork();
  const action = useNetworkAction();

  const [mode, setMode] = useState<ShareMode>("feed");
  const [body, setBody] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>("PUBLIC");
  const [commentPolicy, setCommentPolicy] = useState<CommentPolicy>("EVERYONE");
  const [messageNote, setMessageNote] = useState("");
  const [peerSearch, setPeerSearch] = useState("");
  const [selectedPeerIds, setSelectedPeerIds] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);

  const feedTextareaRef = useRef<HTMLTextAreaElement>(null);
  const messageTextareaRef = useRef<HTMLTextAreaElement>(null);

  const displayName =
    [user?.lastName, user?.firstName].filter(Boolean).join(" ").trim() || user?.email || "";

  // Preview the root original post when sharing an already-shared post.
  const previewSource: SharedPost =
    post.hasSharedPost && post.sharedPost
      ? post.sharedPost
      : {
          id: post.id,
          authorId: post.authorId,
          name: post.name,
          avatarUrl: post.avatarUrl,
          body: post.body,
          createdAt: post.createdAt,
          sharedJob: post.sharedJob,
          jobId: post.jobId,
          jobTitle: post.jobTitle,
          company: post.company,
          visibility: post.visibility,
          attachments: post.attachments || [],
        };

  const firstImage = previewSource.attachments.find((a) => a.kind === "IMAGE");
  const videoCount = previewSource.attachments.filter((a) => a.kind === "VIDEO").length;
  const fileCount = previewSource.attachments.filter((a) => a.kind === "FILE").length;

  const connectionsQuery = useQuery<Person[]>({
    queryKey: ["network", viewerId, "connected-share-targets", peerSearch.trim()],
    queryFn: () => api.people("connected", peerSearch.trim()),
    enabled: open && mode === "message" && viewerId > 0,
    staleTime: 15_000,
  });

  const connections = useMemo(() => connectionsQuery.data || [], [connectionsQuery.data]);

  useEffect(() => {
    if (!open) return;
    setMode("feed");
    setBody("");
    setVisibility("PUBLIC");
    setCommentPolicy("EVERYONE");
    setMessageNote("");
    setPeerSearch("");
    setSelectedPeerIds([]);
    setCopied(false);
  }, [open, post.id]);

  const togglePeer = (peerId: number) => {
    setSelectedPeerIds((prev) =>
      prev.includes(peerId) ? prev.filter((id) => id !== peerId) : [...prev, peerId],
    );
  };

  const handleShareToFeed = () => {
    if (action.isPending) return;
    action.mutate(async () => {
      await api.sharePost(post.id, {
        body: body.trim(),
        visibility,
        commentPolicy,
      });
      toast.success(t("network.sharedSuccess"));
      onOpenChange(false);
    });
  };

  const handleSendViaMessage = () => {
    if (action.isPending || selectedPeerIds.length === 0) return;
    const note = messageNote.trim();
    const recipients = [...selectedPeerIds];
    action.mutate(async () => {
      for (const peerId of recipients) {
        const thread = await api.open(peerId);
        await api.send(thread.id, note, crypto.randomUUID(), null, previewSource.id);
      }
      toast.success(
        recipients.length === 1
          ? t("network.sharedViaMessageSuccess")
          : t("network.sharedViaMessageManySuccess", { count: recipients.length }),
      );
      onOpenChange(false);
    });
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}/feed?post=${post.id}`;
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      setCopied(true);
      toast.success(t("network.postLinkCopied"));
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      toast.error(t("network.error"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:rounded-2xl sm:p-0">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle className="text-lg font-bold text-foreground">
            {t("network.sharePostTitle")}
          </DialogTitle>
          <DialogDescription className="sr-only">{t("network.sharePostPrompt")}</DialogDescription>
        </DialogHeader>

        {/* Share Mode Switcher: Feed Timeline vs Direct Message */}
        <div className="grid grid-cols-2 gap-2 border-b border-border/70 bg-secondary/40 px-6 py-2.5">
          <button
            type="button"
            onClick={() => setMode("feed")}
            className={cn(
              "group flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
              mode === "feed"
                ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary-dark"
                : "bg-white text-slate-600 hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current",
            )}
          >
            <Share2 className={cn("h-3.5 w-3.5", mode === "feed" ? "text-white" : "text-primary group-hover:text-white")} aria-hidden="true" />
            <span>{t("network.shareModeFeed")}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("message")}
            className={cn(
              "group flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
              mode === "message"
                ? "bg-primary text-primary-foreground shadow-sm hover:bg-primary-dark"
                : "bg-white text-slate-600 hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current",
            )}
          >
            <MessageSquare className={cn("h-3.5 w-3.5", mode === "message" ? "text-white" : "text-primary group-hover:text-white")} aria-hidden="true" />
            <span>{t("network.shareModeMessage")}</span>
          </button>
        </div>

        {mode === "feed" && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-secondary/20 px-6 py-3">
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
        )}

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          {mode === "feed" ? (
            <div className="space-y-2">
              <Textarea
                ref={feedTextareaRef}
                aria-label={t("network.sharePostPrompt")}
                value={body}
                autoFocus
                maxLength={4000}
                placeholder={t("network.sharePostPrompt")}
                className="min-h-24 resize-y border-0 bg-transparent p-0 text-[15px] leading-relaxed shadow-none focus-visible:ring-0"
                onChange={(e) => setBody(e.target.value)}
              />
              <div className="flex justify-end">
                <EmojiPickerPopover
                  inDialog
                  showLabel
                  disabled={action.isPending}
                  align="end"
                  side="bottom"
                  onSelect={(emoji) =>
                    insertTextAtCursor(feedTextareaRef.current, body, setBody, emoji, 4000)
                  }
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={peerSearch}
                  onChange={(e) => setPeerSearch(e.target.value)}
                  placeholder={t("network.shareMessageSearchPlaceholder")}
                  aria-label={t("network.shareMessageSearchPlaceholder")}
                  className="h-9 pl-9 text-sm"
                />
              </div>

              <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border bg-secondary/20 p-1.5">
                {connectionsQuery.isLoading ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{t("network.loading")}</span>
                  </div>
                ) : connections.length === 0 ? (
                  <div className="space-y-2 py-5 text-center text-xs text-muted-foreground">
                    <EmptyStateIcon />
                    <p>{t("network.shareMessageEmptyConnections")}</p>
                    <Link
                      to="/network"
                      onClick={() => onOpenChange(false)}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <UsersRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t("network.browsePeople")}</span>
                    </Link>
                  </div>
                ) : (
                  connections.map((person) => {
                    const selected = selectedPeerIds.includes(person.id);
                    return (
                      <button
                        key={person.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => togglePeer(person.id)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                          selected
                            ? "bg-primary/10 text-primary"
                            : "bg-white text-foreground hover:bg-secondary",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Face url={person.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold leading-tight">
                              {person.name}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {[
                                t(`role.${person.role.trim().toUpperCase()}`, {
                                  defaultValue: person.role,
                                }),
                                person.company,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                            selected
                              ? "border-primary bg-primary text-white"
                              : "border-border bg-white",
                          )}
                        >
                          {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="rounded-xl border border-border bg-white p-2.5">
                <Textarea
                  ref={messageTextareaRef}
                  rows={2}
                  aria-label={t("network.shareMessageNotePlaceholder")}
                  value={messageNote}
                  maxLength={4000}
                  placeholder={t("network.shareMessageNotePlaceholder")}
                  className="min-h-14 resize-none border-0 bg-transparent p-0 text-sm leading-relaxed shadow-none focus-visible:ring-0"
                  onChange={(e) => setMessageNote(e.target.value)}
                />
                <div className="mt-1 flex justify-end border-t border-border/50 pt-1">
                  <EmojiPickerPopover
                    inDialog
                    showLabel
                    disabled={action.isPending}
                    align="end"
                    side="top"
                    onSelect={(emoji) =>
                      insertTextAtCursor(
                        messageTextareaRef.current,
                        messageNote,
                        setMessageNote,
                        emoji,
                        4000,
                      )
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Embedded Preview of Original Post */}
          <div className="space-y-2.5 rounded-xl border border-border bg-secondary/30 p-4">
            <div className="flex items-center gap-2.5">
              <Face url={previewSource.avatarUrl} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{previewSource.name}</p>
                <time dateTime={previewSource.createdAt} className="text-xs text-muted-foreground">
                  {new Date(previewSource.createdAt).toLocaleString(i18n.language)}
                </time>
              </div>
            </div>

            {previewSource.body && (
              <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                {previewSource.body}
              </p>
            )}

            {firstImage && (
              <img
                src={resolveSocialMediaUrl(firstImage.url)}
                alt={firstImage.fileName}
                className="max-h-40 w-full rounded-lg border border-border object-cover"
              />
            )}

            {(videoCount > 0 || fileCount > 0) && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {videoCount > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Video className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>
                      {videoCount} {t("network.video")}
                    </span>
                  </span>
                )}
                {fileCount > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                    <span>
                      {fileCount} {t("network.file")}
                    </span>
                  </span>
                )}
              </div>
            )}

            {previewSource.sharedJob && previewSource.jobTitle && (
              <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-medium text-primary">
                <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {previewSource.jobTitle}
                  {previewSource.company ? ` · ${previewSource.company}` : ""}
                </span>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex flex-col gap-2 border-t border-border bg-white px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:space-x-0">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={action.isPending}
            className={cn(
              "group h-9 w-auto gap-1.5 whitespace-nowrap px-3.5",
              copied && "border-emerald-300 bg-emerald-50 text-emerald-700",
            )}
            onClick={() => void handleCopyLink()}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-700 group-hover:text-white" aria-hidden="true" />
            ) : (
              <Link2 className="h-3.5 w-3.5 text-primary group-hover:text-white" aria-hidden="true" />
            )}
            <span>{t(copied ? "network.postLinkCopiedShort" : "network.copyPostLink")}</span>
          </Button>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={action.isPending}
              className="h-9 w-auto whitespace-nowrap px-4"
              onClick={() => onOpenChange(false)}
            >
              {t("network.cancel")}
            </Button>

            {mode === "feed" ? (
              <Button
                type="button"
                size="sm"
                disabled={action.isPending}
                className="h-9 w-auto gap-1.5 whitespace-nowrap px-4"
                onClick={handleShareToFeed}
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("network.shareNow")}</span>
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={action.isPending || selectedPeerIds.length === 0}
                className="h-9 w-auto gap-1.5 whitespace-nowrap px-4"
                onClick={handleSendViaMessage}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {selectedPeerIds.length > 0
                    ? t("network.sendShareMessageCount", { count: selectedPeerIds.length })
                    : t("network.sendShareMessage")}
                </span>
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
