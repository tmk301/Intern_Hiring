import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Archive,
  BellOff,
  Inbox as InboxIcon,
  Loader2,
  Pin,
  Search,
  UsersRound,
} from "lucide-react";
import type { Conversation, Person } from "@/api/network";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyStateIcon, EmptyStateMessage } from "@/components/ui/empty-state-icon";
import { cn } from "@/lib/utils";
import { ConversationMenu } from "./ConversationMenu";
import { useNetwork, useNetworkAction } from "./hooks";
import { Face } from "./People";
import { formatPresenceStatus, isConversationUnread } from "./presenceUtils";

type ConversationListPanelProps = {
  selectedId?: number;
  compact?: boolean;
  onSelectConversation: (conversation: Conversation) => void;
  onDeletedConversation?: (conversationId: number) => void;
};

export function ConversationListPanel({
  selectedId,
  compact = false,
  onSelectConversation,
  onDeletedConversation,
}: ConversationListPanelProps) {
  const { t } = useTranslation();
  const { id: viewerId, api, inbox } = useNetwork();
  const action = useNetworkAction();

  const [tab, setTab] = useState<"active" | "archived">("active");
  const [search, setSearch] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const trimmedSearch = search.trim();
  const searchLower = trimmedSearch.toLowerCase();

  const activeChats = useMemo(() => inbox.filter((c) => !c.archived), [inbox]);
  const archivedChats = useMemo(() => inbox.filter((c) => c.archived), [inbox]);
  const pinnedCount = useMemo(
    () => activeChats.filter((c) => c.pinned).length,
    [activeChats],
  );

  const visibleChats = useMemo(() => {
    const source = trimmedSearch ? inbox : tab === "archived" ? archivedChats : activeChats;
    if (!searchLower) return source;
    return source.filter((c) => c.name.toLowerCase().includes(searchLower));
  }, [inbox, activeChats, archivedChats, tab, trimmedSearch, searchLower]);

  const existingPeerIds = useMemo(() => new Set(inbox.map((c) => c.peerId)), [inbox]);

  const searchPeopleQuery = useQuery<Person[]>({
    queryKey: ["network", viewerId, "chat-user-search", trimmedSearch],
    queryFn: () => api.people("connected", trimmedSearch),
    enabled: trimmedSearch.length > 0 && viewerId > 0,
    staleTime: 15_000,
  });

  const newConnectionMatches = useMemo(
    () => (searchPeopleQuery.data || []).filter((p) => !existingPeerIds.has(p.id)),
    [searchPeopleQuery.data, existingPeerIds],
  );

  const handleOpenPeer = (peer: Person) => {
    action.mutate(async () => {
      const opened = await api.open(peer.id);
      setSearch("");
      setTab(opened.archived ? "archived" : "active");
      onSelectConversation(opened);
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Search input to find conversations or connected users */}
      <div className={cn("space-y-2 border-b border-border/70", compact ? "p-2.5" : "p-3")}>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("network.chat.searchPlaceholder")}
            aria-label={t("network.chat.searchPlaceholder")}
            className="h-8 rounded-full bg-secondary/60 pl-8 pr-3 text-xs focus-visible:bg-white"
          />
        </div>

        {!trimmedSearch && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-secondary/60 p-0.5">
            <button
              type="button"
              onClick={() => setTab("active")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                tab === "active"
                  ? "bg-white text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current",
              )}
            >
              <InboxIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("network.chat.activeTab")}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("archived")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                tab === "archived"
                  ? "bg-white text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current",
              )}
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {archivedChats.length > 0
                  ? `${t("network.chat.archivedTab")} (${archivedChats.length})`
                  : t("network.chat.archivedTab")}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Conversations & Connection Matches */}
      <div className={cn("flex-1 space-y-1 overflow-y-auto", compact ? "p-1.5" : "p-2")}>
        {trimmedSearch && visibleChats.length > 0 && (
          <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t("network.chat.conversationsSection")}
          </p>
        )}

        {visibleChats.map((c) => {
          const unread = isConversationUnread(c);
          const active = c.id === selectedId;
          const presenceText = formatPresenceStatus(c.peerOnline, c.peerLastSeenAt, t, nowMs);

          return (
            <div
              key={c.id}
              className={cn(
                "group flex items-center gap-2 rounded-lg px-2 py-2 transition-colors",
                active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-secondary",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectConversation(c)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none"
              >
                <div className="relative shrink-0">
                  <Face url={c.avatarUrl} size="sm" />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white",
                      c.peerOnline ? "bg-emerald-500" : "bg-slate-300",
                    )}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span
                      className={cn(
                        "truncate text-sm leading-tight",
                        unread ? "font-bold text-foreground" : "font-medium",
                        active && "text-primary",
                      )}
                    >
                      {c.name || t("network.member", { id: c.peerId })}
                    </span>
                    {c.pinned && !c.archived && (
                      <Pin
                        className="h-3 w-3 shrink-0 text-primary"
                        aria-label={t("network.chat.pinnedBadge")}
                      />
                    )}
                    {c.muted && (
                      <BellOff
                        className="h-3 w-3 shrink-0 text-muted-foreground"
                        aria-label={t("network.chat.mutedBadge")}
                      />
                    )}
                  </div>
                  <p
                    className={cn(
                      "mt-0.5 truncate text-[11px] leading-tight",
                      c.peerOnline ? "text-emerald-600" : "text-muted-foreground",
                    )}
                  >
                    {presenceText}
                  </p>
                </div>

                {unread && (
                  <span className="shrink-0">
                    {c.unread > 0 ? (
                      <span
                        className={cn(
                          "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                          c.archived || c.muted
                            ? "bg-slate-300 text-slate-700"
                            : "bg-primary text-primary-foreground",
                        )}
                      >
                        {c.unread > 99 ? "99+" : c.unread}
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "inline-block h-2.5 w-2.5 rounded-full",
                          c.archived || c.muted ? "bg-slate-400" : "bg-primary",
                        )}
                      />
                    )}
                  </span>
                )}
              </button>

              <ConversationMenu
                conversation={c}
                pinnedCount={pinnedCount}
                onDeleted={onDeletedConversation}
                triggerClassName="opacity-70 group-hover:opacity-100"
              />
            </div>
          );
        })}

        {/* Search results for connected users without an open thread yet */}
        {trimmedSearch && (
          <div className="pt-1">
            {searchPeopleQuery.isLoading ? (
              <div className="flex items-center justify-center gap-1.5 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                <span>{t("network.loading")}</span>
              </div>
            ) : (
              <>
                {newConnectionMatches.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {t("network.chat.connectionsSection")}
                    </p>
                    {newConnectionMatches.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        disabled={action.isPending}
                        onClick={() => handleOpenPeer(person)}
                        className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                      >
                        <Face url={person.avatarUrl} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium leading-tight">
                            {person.name}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground group-hover:text-blue-100">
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
                      </button>
                    ))}
                  </div>
                )}

                {visibleChats.length === 0 && newConnectionMatches.length === 0 && (
                  <EmptyStateMessage className="px-2 py-4 text-xs">
                    {t("network.chat.noSearchResults")}
                  </EmptyStateMessage>
                )}
              </>
            )}
          </div>
        )}

        {/* Empty states when not searching */}
        {!trimmedSearch && visibleChats.length === 0 && (
          <div className="space-y-3 p-3 text-center">
            <EmptyStateIcon />
            <p className="text-xs text-muted-foreground">
              {tab === "archived" ? t("network.chat.emptyArchived") : t("network.emptyInbox")}
            </p>
            {tab === "active" && (
              <Button asChild variant="outline" size="sm" className="w-full gap-1.5">
                <Link to="/network">
                  <UsersRound size={15} aria-hidden="true" />
                  <span>{t("network.browsePeople")}</span>
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
