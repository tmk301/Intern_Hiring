import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Compass,
  Heart,
  MessageCircle,
  Pencil,
  PenSquare,
  Send,
  Trash2,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Post } from "@/api/network";
import { useAuth } from "@/context/AuthContext";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { ConfirmActionDialog, More, Notice } from "./NetworkLayout";
import { Face, PersonName } from "./People";
import { ReportButton } from "./ReportButton";

function jobNumber(raw: string) {
  const match = /^(?:\d+|(?:https?:\/\/[^/]+)?\/jobs\/(\d+)\/?(?:[?#].*)?)$/.exec(raw.trim());
  if (!match) return undefined;
  const id = Number(match[1] || match[0]);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function QuickComposer({ job, done }: { job: string; done: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { api, me } = useNetwork();
  const [expanded, setExpanded] = useState(Boolean(job));
  const [body, setBody] = useState("");
  const [attachment, setAttachment] = useState(job);
  const [adding, setAdding] = useState(Boolean(job));
  const id = jobNumber(attachment);
  const action = useNetworkAction();
  const avatarUrl = me?.avatarUrl || user?.avatarUrl;

  if (!expanded) {
    return (
      <div className="space-y-3 rounded-xl border border-border bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <Face url={avatarUrl} userId={me?.id || user?.id} name={me?.name} />
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="flex-1 rounded-full border border-border bg-secondary/60 px-4 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t("network.quickComposePrompt")}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="gap-1.5 text-muted-foreground hover:text-primary"
            onClick={() => {
              setAdding(true);
              setExpanded(true);
            }}
          >
            <BriefcaseBusiness size={16} aria-hidden="true" />
            <span>{t("network.attach")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => setExpanded(true)}
          >
            <PenSquare size={15} aria-hidden="true" />
            <span>{t("network.startPost")}</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-white p-6 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        action.mutate(async () => {
          await api.create(body, adding ? id : undefined);
          setBody("");
          setAttachment("");
          setAdding(false);
          setExpanded(false);
          done();
        });
      }}
    >
      <div className="flex items-center gap-3">
        <Face url={avatarUrl} userId={me?.id || user?.id} name={me?.name} />
        <span className="text-sm font-semibold text-foreground">{t("network.compose")}</span>
      </div>

      <Textarea
        aria-label={t("network.compose")}
        className="min-h-24 resize-y"
        value={body}
        autoFocus
        placeholder={t("network.writePost")}
        maxLength={4000}
        onChange={(e) => setBody(e.target.value)}
      />

      {adding && (
        <label className="block space-y-1.5 text-sm font-medium text-foreground">
          <span>{t("network.jobLink")}</span>
          <Input
            value={attachment}
            onChange={(e) => setAttachment(e.target.value)}
            placeholder={t("network.jobLinkPlaceholder")}
          />
        </label>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => setAdding(!adding)}
        >
          <BriefcaseBusiness size={16} aria-hidden="true" />
          <span>{t(adding ? "network.detach" : "network.attach")}</span>
        </Button>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setExpanded(false);
              if (job) done();
            }}
          >
            {t("network.cancel")}
          </Button>
          <Button disabled={!body.trim() || (adding && !id) || action.isPending} className="gap-1.5">
            <Send size={15} aria-hidden="true" />
            <span>{t("network.publish")}</span>
          </Button>
        </div>
      </div>
    </form>
  );
}

function Comments({ postId }: { postId: number }) {
  const { t, i18n } = useTranslation();
  const { api } = useNetwork();
  const pages = useNetworkPages(["comments", postId], (before) => api.comments(postId, before));
  const [body, setBody] = useState("");
  const action = useNetworkAction();

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate(async () => {
            await api.comment(postId, body);
            setBody("");
          });
        }}
      >
        <Input
          aria-label={t("network.commentBody")}
          value={body}
          maxLength={1500}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("network.commentBody")}
        />
        <Button size="sm" disabled={!body.trim() || action.isPending}>
          {t("network.send")}
        </Button>
      </form>

      {pages.isError && <Notice />}
      {pages.data?.pages.flat().map((c) => (
        <div key={c.id} className="rounded-lg border border-border/60 bg-secondary/60 p-3.5 text-sm">
          <div className="mb-1 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Face url={c.avatarUrl} userId={c.authorId} name={c.name} size="sm" />
              <PersonName id={c.authorId} name={c.name} />
              <time dateTime={c.createdAt} className="text-xs text-muted-foreground">
                {new Date(c.createdAt).toLocaleString(i18n.language)}
              </time>
            </div>
            <ReportButton kind="COMMENT" targetId={c.id} />
          </div>
          <p className="whitespace-pre-wrap break-words leading-relaxed text-foreground">{c.body}</p>
        </div>
      ))}
      <More
        show={pages.hasNextPage}
        busy={pages.isFetchingNextPage}
        onClick={() => void pages.fetchNextPage()}
      />
    </div>
  );
}

export function FeedCard({ post }: { post: Post }) {
  const { t, i18n } = useTranslation();
  const { api, id } = useNetwork();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.body);
  const [comments, setComments] = useState(false);
  const action = useNetworkAction();

  return (
    <article className="space-y-4 rounded-xl border border-border bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
      <header className="flex items-start gap-3">
        <Face url={post.avatarUrl} userId={post.authorId} name={post.name} />
        <div className="min-w-0">
          <PersonName id={post.authorId} name={post.name} />
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[post.headline, new Date(post.createdAt).toLocaleString(i18n.language)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </header>

      {editing ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            action.mutate(async () => {
              await api.edit(post.id, draft);
              setEditing(false);
            });
          }}
        >
          <Textarea
            aria-label={t("network.edit")}
            value={draft}
            maxLength={4000}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="flex items-center gap-2">
            <Button size="sm" disabled={!draft.trim() || action.isPending}>
              {t("network.save")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
              {t("network.cancel")}
            </Button>
          </div>
        </form>
      ) : (
        <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground">
          {post.body}
        </p>
      )}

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

      <div className="flex flex-wrap items-center gap-1 border-t border-border/60 pt-3">
        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5"
          disabled={action.isPending}
          aria-pressed={post.liked}
          onClick={() => action.mutate(() => api.like(post.id, !post.liked))}
        >
          <Heart
            size={16}
            aria-hidden="true"
            className={post.liked ? "fill-primary text-primary" : "text-muted-foreground"}
          />
          <span>
            {t("network.like")} · {post.likes}
          </span>
        </Button>

        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5"
          aria-expanded={comments}
          onClick={() => setComments(!comments)}
        >
          <MessageCircle size={16} aria-hidden="true" className="text-muted-foreground" />
          <span>
            {t("network.comments")} · {post.comments}
          </span>
        </Button>

        <div className="ml-auto flex items-center gap-1">
          {id === post.authorId ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="gap-1.5 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setDraft(post.body);
                  setEditing(true);
                }}
              >
                <Pencil size={14} aria-hidden="true" />
                <span>{t("network.edit")}</span>
              </Button>
              <ConfirmActionDialog
                title={t("network.confirmDeleteTitle")}
                description={t("network.confirmDelete")}
                confirmLabel={t("network.delete")}
                destructive
                busy={action.isPending}
                onConfirm={() => action.mutate(() => api.remove(post.id))}
                trigger={
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1.5 text-muted-foreground hover:text-destructive"
                    disabled={action.isPending}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>{t("network.delete")}</span>
                  </Button>
                }
              />
            </>
          ) : (
            <ReportButton kind="POST" targetId={post.id} />
          )}
        </div>
      </div>

      {comments && <Comments postId={post.id} />}
    </article>
  );
}

export function Feed() {
  const { t } = useTranslation();
  const { id, api } = useNetwork();
  const [params, setParams] = useSearchParams();
  const [scope, setScope] = useState("discover");
  const postId = Number(params.get("post"));
  const job = params.get("job") || "";
  const pages = useNetworkPages(["feed", scope], (before) => api.posts(scope, before), !postId);
  const single = useQuery({
    queryKey: ["network", id, "post", postId],
    queryFn: () => api.post(postId),
    enabled: postId > 0,
  });
  const posts = postId ? (single.data ? [single.data] : []) : pages.data?.pages.flat() || [];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <QuickComposer key={job} job={job} done={() => setParams({})} />

      {postId ? (
        <Button variant="outline" className="gap-2" onClick={() => setParams({})}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t("network.allPosts")}</span>
        </Button>
      ) : (
        <div className="flex flex-wrap gap-2">
          {[
            { key: "discover", Icon: Compass },
            { key: "connections", Icon: UsersRound },
          ].map(({ key, Icon }) => (
            <Button
              key={key}
              variant={key === scope ? "default" : "outline"}
              size="sm"
              className="gap-1.5"
              aria-pressed={key === scope}
              onClick={() => setScope(key)}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{t(`network.${key}`)}</span>
            </Button>
          ))}
        </div>
      )}

      {(postId ? single.isLoading : pages.isLoading) ? (
        <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
          {t("network.loading")}
        </p>
      ) : (postId ? single.isError : pages.isError) ? (
        <Notice />
      ) : (
        !posts.length && <Notice empty />
      )}

      {posts.map((p) => (
        <FeedCard key={p.id} post={p} />
      ))}

      {!postId && (
        <More
          show={pages.hasNextPage}
          busy={pages.isFetchingNextPage}
          onClick={() => void pages.fetchNextPage()}
        />
      )}
    </div>
  );
}
