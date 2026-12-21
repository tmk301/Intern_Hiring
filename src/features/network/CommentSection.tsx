import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  AtSign,
  CornerDownRight,
  Heart,
  Loader2,
  MessageSquareOff,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import type { Comment, CommentMention, Person, Post } from "@/api/network";
import { cn } from "@/lib/utils";
import { EmojiPickerPopover } from "./EmojiPickerPopover";
import { insertTextAtCursor } from "./emojiData";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { More, Notice } from "./NetworkLayout";
import { Face, PersonName } from "./People";
import { ReportButton } from "./ReportButton";

type MentionMatch = {
  start: number;
  end: number;
  query: string;
};

function findActiveMention(text: string, caret: number): MentionMatch | null {
  const beforeCaret = text.slice(0, caret);
  const atIndex = beforeCaret.lastIndexOf("@");
  if (atIndex < 0) return null;
  if (atIndex > 0 && !/\s/.test(beforeCaret[atIndex - 1])) return null;
  const query = beforeCaret.slice(atIndex + 1);
  if (query.includes("\n") || query.includes("@") || query.length > 40) return null;
  return { start: atIndex, end: caret, query };
}

function CommentBodyWithMentions({
  body,
  mentions,
  viewerId,
}: {
  body: string;
  mentions: CommentMention[];
  viewerId: number;
}) {
  const tokens = useMemo(() => {
    if (!mentions || mentions.length === 0) return null;
    const valid = mentions
      .filter((m) => m.name && m.name.trim().length > 0)
      .slice()
      .sort((a, b) => b.name.length - a.name.length);
    if (!valid.length) return null;

    const escaped = valid.map((m) => `@${m.name}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const regex = new RegExp(`(${escaped.join("|")})`, "g");
    const byTag = new Map(valid.map((m) => [`@${m.name}`, m]));

    return body.split(regex).map((part, idx) => {
      const match = byTag.get(part);
      if (!match) return <Fragment key={idx}>{part}</Fragment>;
      const to = match.userId === viewerId ? "/profile" : `/users/${match.userId}`;
      return (
        <Link
          key={idx}
          to={to}
          className="rounded px-0.5 font-semibold text-primary transition-colors hover:bg-primary/10 hover:underline"
        >
          {part}
        </Link>
      );
    });
  }, [body, mentions, viewerId]);

  return (
    <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground">
      {tokens ?? body}
    </p>
  );
}

type CommentFormProps = {
  placeholder: string;
  busy: boolean;
  autoFocus?: boolean;
  initialMention?: CommentMention | null;
  replyingToName?: string | null;
  onCancelReply?: () => void;
  onSubmit: (body: string, mentionIds: number[]) => Promise<void>;
};

function MentionableCommentForm({
  placeholder,
  busy,
  autoFocus = false,
  initialMention = null,
  replyingToName = null,
  onCancelReply,
  onSubmit,
}: CommentFormProps) {
  const { t } = useTranslation();
  const { id: viewerId, api } = useNetwork();
  const [body, setBody] = useState(() => (initialMention ? `@${initialMention.name} ` : ""));
  const [selectedMentions, setSelectedMentions] = useState<CommentMention[]>(() =>
    initialMention ? [initialMention] : [],
  );
  const [caret, setCaret] = useState(() => (initialMention ? initialMention.name.length + 2 : 0));
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    try {
      el.setSelectionRange(len, len);
    } catch {
      // Ignore selection error.
    }
  }, [autoFocus]);

  const activeMention = useMemo(() => {
    const match = findActiveMention(body, caret);
    if (!match) return null;
    if (dismissedAt !== null && dismissedAt === match.start) return null;
    return match;
  }, [body, caret, dismissedAt]);

  const mentionOpen = Boolean(activeMention);
  const mentionQuery = activeMention?.query.trim() ?? "";

  const connectionsQuery = useQuery<Person[]>({
    queryKey: ["network", viewerId, "connected-mentions", mentionQuery],
    queryFn: () => api.people("connected", mentionQuery),
    enabled: mentionOpen && viewerId > 0,
    staleTime: 15_000,
  });

  const suggestions = useMemo(() => connectionsQuery.data || [], [connectionsQuery.data]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [mentionQuery, suggestions.length]);

  const selectConnection = (person: Person) => {
    if (!activeMention) return;
    const tag = `@${person.name} `;
    const next = body.slice(0, activeMention.start) + tag + body.slice(activeMention.end);
    if (next.length > 1500) return;

    const nextCaret = activeMention.start + tag.length;
    setBody(next);
    setCaret(nextCaret);
    setDismissedAt(null);
    setSelectedMentions((prev) =>
      prev.some((m) => m.userId === person.id)
        ? prev
        : [...prev, { userId: person.id, name: person.name }],
    );

    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      try {
        el.setSelectionRange(nextCaret, nextCaret);
      } catch {
        // Ignore selection error.
      }
    });
  };

  const triggerAtSymbol = () => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    const needsSpace = start > 0 && !/\s/.test(body[start - 1]);
    const insertion = needsSpace ? " @" : "@";
    const next = body.slice(0, start) + insertion + body.slice(end);
    if (next.length > 1500) return;
    const nextCaret = start + insertion.length;
    setBody(next);
    setCaret(nextCaret);
    setDismissedAt(null);
    window.requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      try {
        el.setSelectionRange(nextCaret, nextCaret);
      } catch {
        // Ignore selection error.
      }
    });
  };

  const submitForm = async () => {
    const trimmed = body.trim();
    if (!trimmed || busy) return;
    const activeMentionIds = selectedMentions
      .filter((m) => trimmed.includes(`@${m.name}`))
      .map((m) => m.userId);
    try {
      await onSubmit(trimmed, activeMentionIds);
      setBody("");
      setSelectedMentions([]);
      setCaret(0);
      setDismissedAt(null);
    } catch {
      // Error toast is handled by useNetworkAction; preserve draft text on failure.
    }
  };

  return (
    <form
      className="relative space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        void submitForm();
      }}
    >
      {replyingToName && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-primary/5 px-3 py-1.5 text-xs text-primary">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("network.replyingTo", { name: replyingToName })}</span>
          </span>
          {onCancelReply && (
            <button
              type="button"
              aria-label={t("network.cancel")}
              onClick={onCancelReply}
              className="rounded p-0.5 text-muted-foreground transition hover:bg-primary hover:text-primary-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {mentionOpen && (
        <div
          role="listbox"
          aria-label={t("network.mentionTitle")}
          className="absolute bottom-full left-0 right-0 z-30 mb-1.5 overflow-hidden rounded-xl border border-border bg-white shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-border/60 bg-secondary/40 px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
            <span>{t("network.mentionTitle")}</span>
            <span>{t("network.mentionConnectedOnly")}</span>
          </div>
          {connectionsQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>{t("network.loading")}</span>
            </div>
          ) : suggestions.length === 0 ? (
            <p className="px-3 py-3 text-center text-xs text-muted-foreground">
              {t("network.mentionEmpty")}
            </p>
          ) : (
            <div className="max-h-52 overflow-y-auto p-1">
              {suggestions.map((person, index) => {
                const active = index === highlightIndex;
                return (
                  <button
                    key={person.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectConnection(person);
                    }}
                    onMouseEnter={() => setHighlightIndex(index)}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                      active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-secondary",
                    )}
                  >
                    <Face url={person.avatarUrl} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold leading-tight">{person.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {[
                          t(`role.${person.role.trim().toUpperCase()}`, { defaultValue: person.role }),
                          person.company,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-border bg-white p-2 transition-colors focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/15">
        <Textarea
          ref={textareaRef}
          rows={1}
          aria-label={placeholder}
          value={body}
          maxLength={1500}
          disabled={busy}
          placeholder={placeholder}
          className="min-h-[38px] max-h-32 resize-none border-0 bg-transparent px-1.5 py-1 text-sm leading-relaxed shadow-none focus-visible:ring-0"
          onChange={(e) => {
            setBody(e.target.value);
            setCaret(e.target.selectionStart ?? e.target.value.length);
            setDismissedAt(null);
          }}
          onClick={(e) => setCaret(e.currentTarget.selectionStart ?? body.length)}
          onKeyUp={(e) => setCaret(e.currentTarget.selectionStart ?? body.length)}
          onKeyDown={(e) => {
            if (mentionOpen) {
              if (e.key === "ArrowDown" && suggestions.length > 0) {
                e.preventDefault();
                setHighlightIndex((i) => (i + 1) % suggestions.length);
                return;
              }
              if (e.key === "ArrowUp" && suggestions.length > 0) {
                e.preventDefault();
                setHighlightIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
                return;
              }
              if ((e.key === "Enter" || e.key === "Tab") && suggestions[highlightIndex]) {
                e.preventDefault();
                selectConnection(suggestions[highlightIndex]);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setDismissedAt(activeMention?.start ?? null);
                return;
              }
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submitForm();
            }
          }}
        />

        <div className="mt-1 flex items-center justify-between gap-2 border-t border-border/50 pt-1.5">
          <div className="flex items-center gap-0.5">
            <EmojiPickerPopover
              disabled={busy}
              align="start"
              side="top"
              onSelect={(emoji) => {
                const start = textareaRef.current?.selectionStart ?? body.length;
                insertTextAtCursor(textareaRef.current, body, setBody, emoji, 1500);
                setCaret(start + emoji.length);
              }}
            />
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  aria-label={t("network.mentionButtonLabel")}
                  onClick={triggerAtSymbol}
                  className="h-8 w-auto shrink-0 gap-1 px-2 text-slate-600"
                >
                  <AtSign className="h-4 w-4" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipPortal>
                <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                  {t("network.mentionButtonLabel")}
                </TooltipContent>
              </TooltipPortal>
            </Tooltip>
          </div>

          <Button
            type="submit"
            size="sm"
            className="h-8 w-auto gap-1.5 px-3"
            disabled={!body.trim() || busy}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("network.send")}</span>
          </Button>
        </div>
      </div>
    </form>
  );
}

function CommentCard({
  comment,
  viewerId,
  canComment,
  busy,
  isReply = false,
  onLike,
  onReply,
}: {
  comment: Comment;
  viewerId: number;
  canComment: boolean;
  busy: boolean;
  isReply?: boolean;
  onLike: (comment: Comment) => void;
  onReply: (comment: Comment) => void;
}) {
  const { t, i18n } = useTranslation();

  return (
    <div
      className={cn(
        "rounded-xl border border-border/60 text-sm",
        isReply ? "bg-white px-3.5 py-2.5" : "bg-secondary/60 p-3.5",
      )}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Face url={comment.avatarUrl} userId={comment.authorId} name={comment.name} size="sm" />
          <PersonName id={comment.authorId} name={comment.name} />
          <time dateTime={comment.createdAt} className="text-xs text-muted-foreground">
            {new Date(comment.createdAt).toLocaleString(i18n.language)}
          </time>
        </div>
        {comment.authorId !== viewerId && (
          <ReportButton kind="COMMENT" targetId={comment.id} iconOnly />
        )}
      </div>

      <CommentBodyWithMentions
        body={comment.body}
        mentions={comment.mentions || []}
        viewerId={viewerId}
      />

      <div className="mt-2 flex items-center gap-1.5 text-xs">
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              type="button"
              disabled={busy}
              aria-pressed={comment.liked}
              aria-label={t("network.like")}
              onClick={() => onLike(comment)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-full px-2 font-medium transition-colors hover:bg-red-600 hover:text-white hover:[&_svg]:fill-none hover:[&_svg]:text-white",
                comment.liked ? "text-rose-600" : "text-muted-foreground",
              )}
            >
              <Heart
                size={14}
                className={comment.liked ? "fill-current" : ""}
                aria-hidden="true"
              />
              {comment.likes > 0 && <span className="tabular-nums">{comment.likes}</span>}
            </button>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
              {t("network.like")}
            </TooltipContent>
          </TooltipPortal>
        </Tooltip>

        {canComment && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                type="button"
                disabled={busy}
                aria-label={t("network.reply")}
                onClick={() => onReply(comment)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
              >
                <CornerDownRight size={14} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipPortal>
              <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
                {t("network.reply")}
              </TooltipContent>
            </TooltipPortal>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

export function CommentSection({ post }: { post: Post }) {
  const { t } = useTranslation();
  const { id: viewerId, api } = useNetwork();
  const pages = useNetworkPages(["comments", post.id], (before) => api.comments(post.id, before));
  const action = useNetworkAction();

  // Cached connected accounts so replying to a connected user can auto-tag them smoothly.
  const connectedQuery = useQuery<Person[]>({
    queryKey: ["network", viewerId, "connected-mentions", ""],
    queryFn: () => api.people("connected", ""),
    enabled: viewerId > 0 && post.canComment,
    staleTime: 30_000,
  });

  const connectedById = useMemo(
    () => new Map((connectedQuery.data || []).map((p) => [p.id, p])),
    [connectedQuery.data],
  );

  const [replyTarget, setReplyTarget] = useState<{
    rootCommentId: number;
    targetComment: Comment;
    initialMention: CommentMention | null;
    nonce: number;
  } | null>(null);

  const [expandedThreads, setExpandedThreads] = useState<Record<number, boolean>>({});

  const commentNotice =
    post.commentPolicy === "DISABLED"
      ? t("network.commentsDisabledNotice")
      : !post.canComment
        ? t("network.commentsConnectionsOnlyNotice")
        : null;

  const topLevelComments = pages.data?.pages.flat() || [];

  const handleStartReply = (rootCommentId: number, target: Comment) => {
    const isConnectedAuthor = target.authorId !== viewerId && connectedById.has(target.authorId);
    setReplyTarget((prev) => ({
      rootCommentId,
      targetComment: target,
      initialMention: isConnectedAuthor ? { userId: target.authorId, name: target.name } : null,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    setExpandedThreads((prev) => ({ ...prev, [rootCommentId]: true }));
  };

  const handleToggleLike = (comment: Comment) => {
    action.mutate(() => api.likeComment(comment.id, !comment.liked));
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      {commentNotice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-border/60 bg-secondary/50 px-3.5 py-2.5 text-xs text-muted-foreground"
        >
          <MessageSquareOff size={15} aria-hidden="true" className="shrink-0" />
          <span>{commentNotice}</span>
        </div>
      ) : (
        <MentionableCommentForm
          placeholder={t("network.commentBodyPlaceholder")}
          busy={action.isPending}
          onSubmit={async (body, mentionIds) => {
            await action.mutateAsync(() => api.comment(post.id, { body, mentionIds }));
          }}
        />
      )}

      {pages.isError && <Notice />}

      <div className="space-y-3">
        {topLevelComments.map((comment) => {
          const replies = comment.replies || [];
          const expanded = Boolean(expandedThreads[comment.id]) || replies.length <= 2;
          const visibleReplies = expanded ? replies : replies.slice(0, 2);
          const hiddenReplyCount = replies.length - visibleReplies.length;
          const isReplyingHere = replyTarget?.rootCommentId === comment.id;

          return (
            <div key={comment.id} className="space-y-2">
              <CommentCard
                comment={comment}
                viewerId={viewerId}
                canComment={post.canComment}
                busy={action.isPending}
                onLike={handleToggleLike}
                onReply={(target) => handleStartReply(comment.id, target)}
              />

              {(replies.length > 0 || isReplyingHere) && (
                <div className="ml-5 space-y-2 border-l-2 border-primary/20 pl-3.5 sm:ml-7">
                  {visibleReplies.map((reply) => (
                    <CommentCard
                      key={reply.id}
                      comment={reply}
                      viewerId={viewerId}
                      canComment={post.canComment}
                      busy={action.isPending}
                      isReply
                      onLike={handleToggleLike}
                      onReply={(target) => handleStartReply(comment.id, target)}
                    />
                  ))}

                  {hiddenReplyCount > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedThreads((prev) => ({ ...prev, [comment.id]: true }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    >
                      <CornerDownRight size={13} aria-hidden="true" />
                      <span>{t("network.viewMoreReplies", { count: hiddenReplyCount })}</span>
                    </button>
                  )}

                  {isReplyingHere && post.canComment && (
                    <MentionableCommentForm
                      key={`${comment.id}-${replyTarget.nonce}`}
                      placeholder={t("network.replyPlaceholder")}
                      busy={action.isPending}
                      autoFocus
                      initialMention={replyTarget.initialMention}
                      replyingToName={replyTarget.targetComment.name}
                      onCancelReply={() => setReplyTarget(null)}
                      onSubmit={async (body, mentionIds) => {
                        await action.mutateAsync(() =>
                          api.comment(post.id, {
                            body,
                            parentId: comment.id,
                            mentionIds,
                          }),
                        );
                        setReplyTarget(null);
                        setExpandedThreads((prev) => ({ ...prev, [comment.id]: true }));
                      }}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <More
        show={pages.hasNextPage}
        busy={pages.isFetchingNextPage}
        onClick={() => void pages.fetchNextPage()}
      />
    </div>
  );
}
