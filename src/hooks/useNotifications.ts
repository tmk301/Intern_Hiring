import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { notificationApi, type ApiNotification, type ApiUser } from "@/lib/api";
import { isAdminRole, isCandidateRole, isModeratorRole, isRecruiterRole } from "@/lib/roles";

export type NotificationItem = {
  id: string;
  title: string;
  description: string;
  path: string;
  source: "api" | "profile";
  read: boolean;
  createdAt?: string;
  type?: string;
};

const PROFILE_NOTIFICATIONS_EVENT = "internhiring:profile-notifications-changed";

const normalizeNotificationResponse = (
  response: Awaited<ReturnType<typeof notificationApi.list>> | undefined,
): ApiNotification[] => {
  if (!response) return [];
  if (Array.isArray(response)) return response;
  if (Array.isArray(response.content)) return response.content;
  if (Array.isArray(response.notifications)) return response.notifications;
  return [];
};

const getNotificationPath = (notification: ApiNotification, user?: ApiUser | null): string => {
  if (notification.targetUrl || notification.link || notification.path) {
    return notification.targetUrl || notification.link || notification.path || "/profile";
  }

  switch (notification.type) {
    case "SOCIAL_INVITE":
      return "/network?filter=incoming";
    case "SOCIAL_ACCEPT":
      return "/network?filter=connected";
    case "SOCIAL_MESSAGE":
      return `/messages/${Number(notification.message)}`;
    case "SOCIAL_COMMENT":
    case "SOCIAL_COMMENT_REPLY":
    case "SOCIAL_MENTION":
    case "SOCIAL_SHARE":
    case "SOCIAL_POST_LIKE":
    case "SOCIAL_COMMENT_LIKE":
      return "/feed?post=" + Number(notification.message);
    case "NEW_APPLICATION":
      return isRecruiterRole(user?.role)
        ? notification.jobId
          ? `/recruiter?focus=applications&jobId=${notification.jobId}`
          : "/recruiter?focus=applications"
        : "/admin?section=employer-requests";
    case "NEW_BLIND_APPLICATION":
    case "SLA_REMINDER_24H":
      return notification.jobId
        ? `/recruiter?focus=applications&jobId=${notification.jobId}`
        : "/recruiter?focus=applications";
    case "SLA_OVERDUE":
    case "SLA_POSTING_BLOCKED":
      return notification.jobId
        ? `/recruiter?focus=overdue&jobId=${notification.jobId}`
        : "/recruiter?focus=overdue";
    case "JOB_PENDING_REVIEW":
    case "JOB_APPROVED":
    case "JOB_REJECTED":
      return isRecruiterRole(user?.role) ? "/recruiter" : "/admin?section=jobs";
    case "JOB_REVIEW_REQUEST":
      if (isAdminRole(user?.role)) return "/admin?section=jobs";
      if (isModeratorRole(user?.role)) return "/moderator";
      return "/admin?section=jobs";
    case "APPLICATION_SHORTLISTED":
    case "APPLICATION_ACCEPTED":
    case "APPLICATION_REJECTED":
    case "APPLICATION_EXPIRED_NO_RESPONSE":
    case "MICRO_TASK_AUTO_SUBMITTED":
      return "/applications";
    case "PAYMENT_COMPLETED":
    case "PAYMENT_FAILED":
      return "/purchase";
    default:
      return notification.jobId ? "/jobs" : "/profile";
  }
};

const readStoredSet = (key: string): Set<string> => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch {
    return new Set();
  }
};

export function useNotifications(user: ApiUser | null, token: string | null) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const userId = user?.id ? String(user.id) : "";
  const queryKey = useMemo(() => ["notifications", userId, i18n.resolvedLanguage] as const, [userId, i18n.resolvedLanguage]);

  const [profileVersion, setProfileVersion] = useState(0);

  useEffect(() => {
    const onChanged = () => setProfileVersion((v) => v + 1);
    window.addEventListener(PROFILE_NOTIFICATIONS_EVENT, onChanged);
    return () => window.removeEventListener(PROFILE_NOTIFICATIONS_EVENT, onChanged);
  }, []);

  const readProfileIds = useMemo(() => {
    void profileVersion;
    return userId ? readStoredSet(`notifications_read_profile_${userId}`) : new Set<string>();
  }, [userId, profileVersion]);

  const deletedProfileIds = useMemo(() => {
    void profileVersion;
    return userId ? readStoredSet(`notifications_deleted_profile_${userId}`) : new Set<string>();
  }, [userId, profileVersion]);

  const query = useQuery({
    queryKey,
    queryFn: () => notificationApi.list(token!),
    enabled: Boolean(token && userId),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const apiNotifications = useMemo<NotificationItem[]>(() => {
    return normalizeNotificationResponse(query.data).map((notification) => {
      const read = Boolean(notification.read || notification.isRead || notification.readAt);
      const isSocialNotice = [
        "SOCIAL_INVITE",
        "SOCIAL_ACCEPT",
        "SOCIAL_MESSAGE",
        "SOCIAL_COMMENT",
        "SOCIAL_COMMENT_REPLY",
        "SOCIAL_MENTION",
        "SOCIAL_SHARE",
        "SOCIAL_POST_LIKE",
        "SOCIAL_COMMENT_LIKE",
      ].includes(notification.type || "");

      return {
        id: String(notification.id),
        title: isSocialNotice
          ? t(`network.notices.${notification.type}`)
          : notification.title || t("notifications.title"),
        description: isSocialNotice
          ? ""
          : notification.message || notification.content || notification.description || "",
        path: getNotificationPath(notification, user),
        source: "api",
        read,
        createdAt: notification.createdAt,
        type: notification.type,
      };
    });
  }, [query.data, t, user]);

  const profileNotifications = useMemo<NotificationItem[]>(() => {
    if (!user) return [];
    const items: NotificationItem[] = [];

    if (isCandidateRole(user.role) && !user.cvList?.length) {
      const id = "missing-cv";
      if (!deletedProfileIds.has(id)) {
        items.push({
          id,
          title: t("notifications.missingCvTitle"),
          description: t("notifications.missingCvDescription"),
          path: "/profile",
          source: "profile",
          read: readProfileIds.has(id),
        });
      }
    }

    if (!user.phoneNumber || !user.gender || !user.dob) {
      const id = "incomplete-profile";
      if (!deletedProfileIds.has(id)) {
        items.push({
          id,
          title: t("notifications.incompleteProfileTitle"),
          description: t("notifications.incompleteProfileDescription"),
          path: "/profile",
          source: "profile",
          read: readProfileIds.has(id),
        });
      }
    }

    return items;
  }, [deletedProfileIds, readProfileIds, t, user]);

  const notifications = useMemo(
    () => [...apiNotifications, ...profileNotifications],
    [apiNotifications, profileNotifications],
  );

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  const notifyProfileState = useCallback(() => {
    window.dispatchEvent(new Event(PROFILE_NOTIFICATIONS_EVENT));
  }, []);

  const updateCachedApiList = useCallback(
    (updater: (items: ApiNotification[]) => ApiNotification[]) => {
      queryClient.setQueryData(queryKey, (previous: Awaited<ReturnType<typeof notificationApi.list>> | undefined) => {
        const list = normalizeNotificationResponse(previous);
        return updater(list);
      });
    },
    [queryClient, queryKey],
  );

  const markAsRead = useCallback(
    async (notification: NotificationItem) => {
      if (notification.read) return;

      if (notification.source === "profile") {
        if (!userId) return;
        const next = new Set(readStoredSet(`notifications_read_profile_${userId}`));
        next.add(notification.id);
        localStorage.setItem(`notifications_read_profile_${userId}`, JSON.stringify([...next]));
        notifyProfileState();
        return;
      }

      updateCachedApiList((items) =>
        items.map((item) =>
          String(item.id) === notification.id ? { ...item, read: true, isRead: true } : item,
        ),
      );

      if (token) {
        try {
          await notificationApi.markAsRead(token, notification.id);
        } catch {
          void queryClient.invalidateQueries({ queryKey });
        }
      }
    },
    [notifyProfileState, queryClient, queryKey, token, updateCachedApiList, userId],
  );

  const markManyAsRead = useCallback(
    async (ids: Set<string>) => {
      if (ids.size === 0) return;

      const unreadTargets = notifications.filter((n) => ids.has(n.id) && !n.read);
      if (unreadTargets.length === 0) return;

      const selectedProfileTargets = unreadTargets.filter((n) => n.source === "profile");
      if (userId && selectedProfileTargets.length > 0) {
        const next = new Set(readStoredSet(`notifications_read_profile_${userId}`));
        selectedProfileTargets.forEach((n) => next.add(n.id));
        localStorage.setItem(`notifications_read_profile_${userId}`, JSON.stringify([...next]));
        notifyProfileState();
      }

      const selectedApiIds = unreadTargets.filter((n) => n.source === "api").map((n) => n.id);
      if (selectedApiIds.length > 0) {
        const apiIdSet = new Set(selectedApiIds);
        updateCachedApiList((items) =>
          items.map((item) =>
            apiIdSet.has(String(item.id)) ? { ...item, read: true, isRead: true } : item,
          ),
        );

        if (token) {
          const totalUnreadApi = apiNotifications.filter((n) => !n.read).length;
          if (selectedApiIds.length === totalUnreadApi) {
            try {
              await notificationApi.markAllAsRead(token);
            } catch {
              await Promise.allSettled(selectedApiIds.map((id) => notificationApi.markAsRead(token, id)));
              void queryClient.invalidateQueries({ queryKey });
            }
          } else {
            try {
              await notificationApi.markManyAsRead(token, selectedApiIds);
            } catch {
              void queryClient.invalidateQueries({ queryKey });
            }
          }
        }
      }
    },
    [
      apiNotifications,
      notifications,
      notifyProfileState,
      queryClient,
      queryKey,
      token,
      updateCachedApiList,
      userId,
    ],
  );

  const markAllAsRead = useCallback(async () => {
    if (userId && profileNotifications.length > 0) {
      const next = new Set(readStoredSet(`notifications_read_profile_${userId}`));
      profileNotifications.forEach((n) => next.add(n.id));
      localStorage.setItem(`notifications_read_profile_${userId}`, JSON.stringify([...next]));
      notifyProfileState();
    }

    const unreadApiIds = apiNotifications.filter((n) => !n.read).map((n) => n.id);
    updateCachedApiList((items) => items.map((item) => ({ ...item, read: true, isRead: true })));

    if (!token || unreadApiIds.length === 0) return;

    try {
      await notificationApi.markAllAsRead(token);
    } catch {
      await Promise.allSettled(unreadApiIds.map((id) => notificationApi.markAsRead(token, id)));
      void queryClient.invalidateQueries({ queryKey });
    }
  }, [apiNotifications, notifyProfileState, profileNotifications, queryClient, queryKey, token, updateCachedApiList, userId]);

  const deleteMany = useCallback(
    async (ids: Set<string>) => {
      if (ids.size === 0) return;

      const selectedApiIds = notifications
        .filter((n) => ids.has(n.id) && n.source === "api")
        .map((n) => n.id);

      const selectedProfileIds = [...ids].filter(
        (id) => id.startsWith("missing-") || id.startsWith("incomplete-"),
      );

      if (userId && selectedProfileIds.length > 0) {
        const next = new Set(readStoredSet(`notifications_deleted_profile_${userId}`));
        selectedProfileIds.forEach((id) => next.add(id));
        localStorage.setItem(`notifications_deleted_profile_${userId}`, JSON.stringify([...next]));
        notifyProfileState();
      }

      if (selectedApiIds.length > 0) {
        const apiIdSet = new Set(selectedApiIds);
        updateCachedApiList((items) => items.filter((item) => !apiIdSet.has(String(item.id))));
        if (token) {
          try {
            await notificationApi.deleteMany(token, selectedApiIds);
          } catch {
            void queryClient.invalidateQueries({ queryKey });
          }
        }
      }
    },
    [notifications, notifyProfileState, queryClient, queryKey, token, updateCachedApiList, userId],
  );

  return {
    notifications,
    unreadCount,
    isLoading: query.isLoading,
    isError: query.isError,
    refresh: () => void queryClient.invalidateQueries({ queryKey }),
    markAsRead,
    markManyAsRead,
    markAllAsRead,
    deleteMany,
  };
}

export function useNotificationDocumentBadge(unreadCount: number) {
  useEffect(() => {
    const titleEl = document.querySelector("title");
    if (titleEl) {
      const rawTitle = titleEl.textContent || "InternHiring";
      const baseTitle = rawTitle.replace(/\s*\(\d+\)/g, "");
      const targetTitle = unreadCount > 0 ? `${baseTitle} (${unreadCount})` : baseTitle;
      if (titleEl.textContent !== targetTitle) {
        titleEl.textContent = targetTitle;
      }
    }

    let faviconEl = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (!faviconEl) {
      faviconEl = document.createElement("link");
      faviconEl.rel = "icon";
      document.head.appendChild(faviconEl);
    }

    if (unreadCount === 0) {
      faviconEl.href = "/favicon.ico";
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = "/favicon.ico";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 32, 32);

      const radius = 6;
      ctx.beginPath();
      ctx.arc(32 - radius, radius, radius, 0, 2 * Math.PI, false);
      ctx.fillStyle = "#ef4444";
      ctx.fill();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();

      faviconEl!.href = canvas.toDataURL("image/png");
    };
  }, [unreadCount]);
}
