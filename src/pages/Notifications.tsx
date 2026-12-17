import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bell, CheckCheck, CheckSquare, ChevronRight, SlidersHorizontal, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useNotifications, type NotificationItem } from "@/hooks/useNotifications";
import { paginateItems } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { PaginationControls } from "@/components/ui/pagination-controls";

const PAGE_SIZE = 10;

export default function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const {
    notifications,
    unreadCount,
    isLoading,
    isError,
    markAsRead,
    markManyAsRead,
    deleteMany,
  } = useNotifications(user, token);

  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filtered = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.read) : notifications),
    [filter, notifications],
  );

  const paginated = useMemo(
    () => paginateItems(filtered, page, PAGE_SIZE),
    [filtered, page],
  );

  useEffect(() => {
    setPage(paginated.page);
  }, [paginated.page]);

  useEffect(() => {
    setSelectedIds((current) => {
      const validIds = new Set(filtered.map((n) => n.id));
      const next = new Set([...current].filter((id) => validIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [filtered]);

  useEffect(() => {
    if (filtered.length === 0 && selectMode) {
      setSelectMode(false);
      setSelectedIds(new Set());
    }
  }, [filtered.length, selectMode]);

  const toggleSelection = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allSelected = filtered.length > 0 && selectedIds.size === filtered.length;

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(filtered.map((n) => n.id)));
  };

  const handleOpen = async (notification: NotificationItem) => {
    if (selectMode) {
      toggleSelection(notification.id);
      return;
    }
    await markAsRead(notification);
    navigate(notification.path);
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    const idsToDelete = new Set(selectedIds);
    setSelectedIds(new Set());
    setSelectMode(false);
    await deleteMany(idsToDelete);
  };

  const handleMarkSelectedRead = async () => {
    if (selectedIds.size === 0) return;
    const idsToMark = new Set(selectedIds);
    setSelectedIds(new Set());
    setSelectMode(false);
    await markManyAsRead(idsToMark);
  };

  return (
    <main className="min-h-screen bg-slate-50 text-foreground">
      <header className="hero-gradient py-8 text-white shadow-sm">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-white md:text-4xl">
            {t("notifications.pageTitle")}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-blue-100/90">
            {t("notifications.pageSubtitle")}
          </p>
        </div>
      </header>

      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-8">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={filter === "all" ? "default" : "outline"}
            className="w-auto px-4"
            aria-pressed={filter === "all"}
            onClick={() => {
              setFilter("all");
              setPage(1);
            }}
          >
            {t("notifications.filterAll")} ({notifications.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "unread" ? "default" : "outline"}
            className="w-auto px-4"
            aria-pressed={filter === "unread"}
            onClick={() => {
              setFilter("unread");
              setPage(1);
            }}
          >
            {t("notifications.filterUnread")} ({unreadCount})
          </Button>

          {filtered.length > 0 && (
            <div
              className={cn(
                "inline-flex max-w-full flex-wrap items-center rounded-lg border bg-white shadow-sm transition-colors sm:flex-nowrap",
                selectMode ? "border-primary/40" : "border-input",
              )}
            >
              <button
                type="button"
                aria-expanded={selectMode}
                onClick={() => {
                  if (selectMode) {
                    setSelectedIds(new Set());
                    setSelectMode(false);
                  } else {
                    setSelectMode(true);
                  }
                }}
                className={cn(
                  "group inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selectMode
                    ? "bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current sm:rounded-r-none"
                    : "text-foreground hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current",
                )}
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0 text-primary group-hover:!text-white" aria-hidden="true" />
                <span>{t("notifications.manage")}</span>
                <ChevronRight
                  className={cn(
                    "h-4 w-4 shrink-0 text-primary transition-transform duration-200 group-hover:!text-white",
                    selectMode && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>

              <div
                aria-hidden={!selectMode}
                className={cn(
                  "grid transition-all duration-300 ease-out",
                  selectMode
                    ? "grid-cols-[1fr] opacity-100"
                    : "pointer-events-none grid-cols-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <div className="flex flex-wrap items-center gap-1 border-t border-border px-1.5 py-1 sm:flex-nowrap sm:border-l sm:border-t-0 sm:py-0">
                    <button
                      type="button"
                      tabIndex={selectMode ? 0 : -1}
                      onClick={toggleSelectAll}
                      className="group inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <CheckSquare className="h-3.5 w-3.5 shrink-0 text-primary group-hover:!text-white" aria-hidden="true" />
                      <span>
                        {allSelected ? t("notifications.clearSelection") : t("notifications.selectAll")}
                      </span>
                    </button>

                    <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />

                    <button
                      type="button"
                      tabIndex={selectMode ? 0 : -1}
                      disabled={selectedIds.size === 0}
                      onClick={() => void handleDeleteSelected()}
                      className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t("notifications.deleteWithCount", { count: selectedIds.size })}</span>
                    </button>

                    <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />

                    <button
                      type="button"
                      tabIndex={selectMode ? 0 : -1}
                      disabled={selectedIds.size === 0}
                      onClick={() => void handleMarkSelectedRead()}
                      className="group inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45"
                    >
                      <CheckCheck className="h-3.5 w-3.5 shrink-0 text-primary group-hover:!text-white" aria-hidden="true" />
                      <span>{t("notifications.markReadWithCount", { count: selectedIds.size })}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {isLoading ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm">
            {t("network.loading")}
          </p>
        ) : isError ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm">
            {t("network.error")}
          </p>
        ) : filtered.length === 0 ? (
          <div role="status" className="rounded-xl border border-border bg-white p-10 text-center shadow-sm">
            <Bell className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              {t(filter === "unread" ? "notifications.emptyUnread" : "notifications.empty")}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
            <ul className="divide-y divide-border">
              {paginated.items.map((notification) => (
                <li
                  key={notification.id}
                  className={cn(
                    "flex items-start gap-3 px-5 py-4 transition-colors hover:bg-primary/5",
                    !notification.read && "bg-primary/[0.03]",
                  )}
                >
                  {selectMode && (
                    <Checkbox
                      className="mt-1"
                      checked={selectedIds.has(notification.id)}
                      onCheckedChange={() => toggleSelection(notification.id)}
                      aria-label={t("notifications.selectNotification")}
                    />
                  )}
                  <span
                    className={cn(
                      "mt-2 h-2.5 w-2.5 shrink-0 rounded-full",
                      notification.read ? "bg-transparent" : "bg-primary",
                    )}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left focus:outline-none focus-visible:underline"
                    onClick={() => void handleOpen(notification)}
                  >
                    <span
                      className={cn(
                        "block text-sm sm:text-[15px]",
                        notification.read ? "font-normal text-foreground/85" : "font-semibold text-foreground",
                      )}
                    >
                      {notification.title}
                    </span>
                    {notification.description && (
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        {notification.description}
                      </span>
                    )}
                    {notification.createdAt && (
                      <time
                        dateTime={notification.createdAt}
                        className="mt-1 block text-xs text-muted-foreground"
                      >
                        {new Date(notification.createdAt).toLocaleString(i18n.language)}
                      </time>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-border px-4 py-3">
              <PaginationControls
                page={paginated.page}
                totalPages={paginated.totalPages}
                onPageChange={setPage}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
