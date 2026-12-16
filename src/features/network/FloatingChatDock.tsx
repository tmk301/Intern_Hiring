import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronDown, ChevronUp, Maximize2, MessageSquare } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ConversationListPanel } from "./ConversationListPanel";
import { ConversationThread } from "./ConversationThread";
import { useNetwork } from "./hooks";
import { countNotificationUnreadMessages } from "./presenceUtils";

export function FloatingChatDock() {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuth();
  const { enabled, inbox, online } = useNetwork();
  const location = useLocation();
  const navigate = useNavigate();

  const [dockOpen, setDockOpen] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);

  const unreadCount = useMemo(() => countNotificationUnreadMessages(inbox), [inbox]);
  const pinnedCount = useMemo(
    () => inbox.filter((c) => !c.archived && c.pinned).length,
    [inbox],
  );
  const activeConversation = useMemo(
    () => inbox.find((c) => c.id === activeConversationId) || null,
    [inbox, activeConversationId],
  );

  // Hide floating dock for guests, when social is disabled, on /messages, or during timed blind micro-task sessions.
  if (
    !isAuthenticated ||
    !enabled ||
    location.pathname.startsWith("/messages") ||
    location.pathname.endsWith("/micro-task")
  ) {
    return null;
  }

  return (
    <div
      aria-label={t("network.messages")}
      className="pointer-events-none fixed bottom-0 right-4 z-40 flex items-end gap-3"
    >
      {/* Active Mini Chat Window (sits cleanly to the left of the drawer on desktop) */}
      {activeConversation && (
        <div className="pointer-events-auto h-[452px] w-[332px] max-w-[calc(100vw-2rem)] sm:w-[348px]">
          <ConversationThread
            key={activeConversation.id}
            conversation={activeConversation}
            pinnedCount={pinnedCount}
            compact
            onClose={() => setActiveConversationId(null)}
            onDeleted={() => setActiveConversationId(null)}
            onExpandFullPage={() => {
              const id = activeConversation.id;
              setActiveConversationId(null);
              setDockOpen(false);
              navigate(`/messages/${id}`);
            }}
          />
        </div>
      )}

      {/* Collapsible Floating Messaging Drawer */}
      <div
        className={cn(
          "pointer-events-auto flex w-72 flex-col overflow-hidden rounded-t-xl border border-b-0 border-border bg-white shadow-2xl transition-all duration-200 sm:w-80",
          activeConversation && "hidden md:flex",
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-white px-3.5 py-2.5">
          <button
            type="button"
            aria-expanded={dockOpen}
            aria-label={t(dockOpen ? "network.chat.dockClose" : "network.chat.dockOpen")}
            onClick={() => setDockOpen((prev) => !prev)}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none"
          >
            <div className="relative shrink-0">
              <Avatar className="h-7 w-7 border border-border">
                <AvatarImage src={user?.avatarUrl} alt={user?.firstName || ""} />
                <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                  {user?.firstName?.charAt(0) || <MessageSquare className="h-3.5 w-3.5" />}
                </AvatarFallback>
              </Avatar>
              <span
                aria-hidden="true"
                className={cn(
                  "absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white",
                  online ? "bg-emerald-500" : "bg-slate-300",
                )}
              />
            </div>

            <span className="truncate text-sm font-semibold text-foreground">
              {t("network.messages")}
            </span>

            {unreadCount > 0 && (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-[11px] font-bold text-destructive-foreground">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          <div className="flex shrink-0 items-center gap-0.5">
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={t("network.chat.openFullPage")}
                  onClick={() => {
                    setDockOpen(false);
                    navigate("/messages");
                  }}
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

            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-label={t(dockOpen ? "network.chat.dockClose" : "network.chat.dockOpen")}
                  onClick={() => setDockOpen((prev) => !prev)}
                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
                >
                  {dockOpen ? (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipPortal>
                <TooltipContent side="top" className="px-2 py-1 text-xs">
                  {t(dockOpen ? "network.chat.dockClose" : "network.chat.dockOpen")}
                </TooltipContent>
              </TooltipPortal>
            </Tooltip>
          </div>
        </div>

        {dockOpen && (
          <div className="h-[396px] bg-white">
            <ConversationListPanel
              compact
              selectedId={activeConversation?.id}
              onSelectConversation={(c) => setActiveConversationId(c.id)}
              onDeletedConversation={(deletedId) => {
                if (activeConversationId === deletedId) {
                  setActiveConversationId(null);
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
