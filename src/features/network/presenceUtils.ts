import type { TFunction } from "i18next";
import type { Conversation } from "@/api/network";

export const MAX_MESSAGE_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const MAX_PINNED_CONVERSATIONS = 3;
export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function formatPresenceStatus(
  online: boolean,
  lastSeenAt: string | null | undefined,
  t: TFunction,
  nowMs = Date.now(),
): string {
  if (online) return t("network.presence.online");
  if (!lastSeenAt) return t("network.presence.offline");

  const parsed = new Date(lastSeenAt).getTime();
  if (Number.isNaN(parsed)) return t("network.presence.offline");

  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 60) return t("network.presence.offlineJustNow");

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t("network.presence.offlineMinutes", { count: diffMin });

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return t("network.presence.offlineHours", { count: diffHours });

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return t("network.presence.offlineDays", { count: diffDays });

  const diffMonths = Math.max(1, Math.floor(diffDays / 30));
  return t("network.presence.offlineMonths", { count: diffMonths });
}

export function isConversationUnread(c: Conversation): boolean {
  return c.unread > 0 || c.markedUnread;
}

export function countNotificationUnreadMessages(inbox: Conversation[]): number {
  return inbox.reduce((total, item) => {
    if (item.archived || item.muted) return total;
    if (item.unread > 0) return total + item.unread;
    if (item.markedUnread) return total + 1;
    return total;
  }, 0);
}
