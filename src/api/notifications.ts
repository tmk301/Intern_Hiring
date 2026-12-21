import { apiRequest, authHeaders } from "@/api/client";

export type ApiNotification = {
  id: string | number;
  title?: string;
  message?: string;
  content?: string;
  description?: string;
  isRead?: boolean;
  read?: boolean;
  readAt?: string | null;
  type?: string;
  jobApplicationId?: string | number | null;
  jobId?: string | number | null;
  createdAt?: string;
  targetUrl?: string;
  link?: string;
  path?: string;
};

export type NotificationListResponse =
  | ApiNotification[]
  | {
      content?: ApiNotification[];
      notifications?: ApiNotification[];
    };

export const notificationApi = {
  list: (token: string) =>
    apiRequest<NotificationListResponse>("/api/notifications", {
      headers: authHeaders(token),
    }),

  markAsRead: (token: string, notificationId: string | number) =>
    apiRequest<void>(`/api/notifications/${encodeURIComponent(String(notificationId))}/read`, {
      method: "POST",
      headers: authHeaders(token),
    }),

  markAllAsRead: (token: string) =>
    apiRequest<void>("/api/notifications/read-all", {
      method: "POST",
      headers: authHeaders(token),
    }),

  markManyAsRead: (token: string, notificationIds: Array<string | number>) =>
    apiRequest<{ message: string }>("/api/notifications/read-bulk", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(notificationIds.map((id) => Number(id)).filter((id) => Number.isFinite(id))),
    }),

  delete: (token: string, notificationId: string | number) =>
    apiRequest<void>(`/api/notifications/${encodeURIComponent(String(notificationId))}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),

  deleteMany: (token: string, notificationIds: Array<string | number>) =>
    apiRequest<void>("/api/notifications/bulk", {
      method: "DELETE",
      headers: authHeaders(token),
      body: JSON.stringify(notificationIds.map((id) => Number(id)).filter((id) => Number.isFinite(id))),
    }),

  deleteAll: (token: string) =>
    apiRequest<void>("/api/notifications", {
      method: "DELETE",
      headers: authHeaders(token),
    }),
};
