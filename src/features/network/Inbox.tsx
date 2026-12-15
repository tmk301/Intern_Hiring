import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Lock, Send, UsersRound, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Conversation } from "@/api/network";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { More, Notice } from "./NetworkLayout";
import { Face, PersonName } from "./People";
import { ReportButton } from "./ReportButton";

function Thread({ conversation }: { conversation: Conversation }) {
  const { id, api, online } = useNetwork();
  const cache = useQueryClient();
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState("");
  const pending = useRef<{ body: string; key: string } | null>(null);
  const [visible, setVisible] = useState(document.visibilityState === "visible");
  const lastRead = useRef(0);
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

  // A lost POST response leaves the draft and its idempotency key intact.
  const send = () => {
    const body = draft.trim();
    if (!body || !conversation.writable) return;
    if (pending.current?.body !== body) pending.current = { body, key: crypto.randomUUID() };
    const key = pending.current.key;
    action.mutate(async () => {
      await api.send(conversation.id, body, key);
      pending.current = null;
      setDraft("");
      nearEnd.current = true;
    });
  };

  return (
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
          return (
            <div key={m.id} className={mine ? "flex justify-end" : "flex justify-start"}>
              <div
                className={`max-w-[85%] rounded-xl px-4 py-2.5 shadow-sm ${
                  mine
                    ? "bg-primary text-primary-foreground"
                    : "border border-border/60 bg-secondary text-foreground"
                }`}
              >
                <p
                  className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${
                    m.hidden ? "italic opacity-80" : ""
                  }`}
                >
                  {m.hidden ? t("network.hiddenMessage") : m.body}
                </p>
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
          className="space-y-2.5 border-t border-border bg-secondary/30 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <Textarea
            aria-label={t("network.writeMessage")}
            className="min-h-20 bg-white"
            value={draft}
            maxLength={4000}
            disabled={action.isPending}
            placeholder={t("network.writeMessage")}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && draft.trim() && !action.isPending) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="flex justify-end">
            <Button disabled={!draft.trim() || action.isPending} className="gap-1.5">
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
