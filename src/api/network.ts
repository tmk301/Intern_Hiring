import { API_BASE_URL, ApiError, apiRequest, authHeaders } from "./client";
import { getResolvedLanguage } from "@/lib/i18n";

export type Relation = "SELF" | "NONE" | "OUTGOING" | "INCOMING" | "CONNECTED";
export type PostVisibility = "PUBLIC" | "CONNECTIONS" | "ONLY_ME";
export type CommentPolicy = "EVERYONE" | "CONNECTIONS" | "DISABLED";
export type AttachmentKind = "IMAGE" | "VIDEO" | "FILE";
export type MessageAttachmentKind = "IMAGE" | "FILE";

export interface PostAttachment {
  id?: number;
  kind: AttachmentKind;
  url: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface MessageAttachment {
  kind: MessageAttachmentKind;
  url: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface Person {
  id: number;
  name: string;
  avatarUrl?: string;
  themeColor?: string;
  isMember?: boolean;
  companyId?: number;
  company?: string;
  role: string;
  relation: Relation;
}

export interface ProfileCounts {
  all: number;
  incoming: number;
  outgoing: number;
  connected: number;
  blocked: number;
}
export interface ProfilePage {
  items: Person[];
  totalElements: number;
  page: number;
  totalPages: number;
}

export interface SharedPost {
  id: number;
  authorId: number;
  name: string;
  avatarUrl?: string;
  body: string;
  createdAt: string;
  sharedJob: boolean;
  jobId?: number;
  jobTitle?: string;
  company?: string;
  visibility: PostVisibility;
  attachments: PostAttachment[];
}

export interface Post {
  id: number;
  authorId: number;
  name: string;
  avatarUrl?: string;
  body: string;
  createdAt: string;
  editedAt?: string | null;
  editCount?: number;
  sharedJob: boolean;
  jobId?: number;
  jobTitle?: string;
  company?: string;
  visibility: PostVisibility;
  commentPolicy: CommentPolicy;
  scheduledAt?: string | null;
  canComment: boolean;
  hasSharedPost: boolean;
  sharedPostId?: number | null;
  sharedPost?: SharedPost | null;
  attachments: PostAttachment[];
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: number;
  shares: number;
}

export interface PostRevision {
  id: number;
  versionNo: number;
  current: boolean;
  body: string;
  visibility: PostVisibility;
  commentPolicy: CommentPolicy;
  sharedJob: boolean;
  jobId?: number | null;
  jobTitle?: string | null;
  company?: string | null;
  attachments: PostAttachment[];
  timestamp: string;
}

export interface SharePostInput {
  body?: string;
  visibility?: PostVisibility;
  commentPolicy?: CommentPolicy;
}

export interface PostInput {
  body: string;
  jobId?: number | null;
  visibility?: PostVisibility;
  commentPolicy?: CommentPolicy;
  scheduledAt?: string | null;
  attachments?: PostAttachment[];
  clearDraft?: boolean;
  clearJob?: boolean;
}

export interface SavedDraft {
  body: string;
  visibility: PostVisibility;
  commentPolicy: CommentPolicy;
  jobId?: number | null;
  scheduledAt?: string | null;
  attachments: PostAttachment[];
  updatedAt: string;
}

export interface CommentMention {
  userId: number;
  name: string;
}

export interface Comment {
  id: number;
  authorId: number;
  name: string;
  avatarUrl?: string;
  body: string;
  createdAt: string;
  parentId?: number | null;
  likes: number;
  liked: boolean;
  replyCount: number;
  mentions: CommentMention[];
  replies: Comment[];
}

export interface CommentInput {
  body: string;
  parentId?: number | null;
  mentionIds?: number[];
}

export interface Conversation {
  id: number;
  peerId: number;
  name: string;
  avatarUrl?: string;
  writable: boolean;
  unread: number;
  lastId: number;
  peerReadId: number;
  archived: boolean;
  muted: boolean;
  pinned: boolean;
  pinnedAt?: string | null;
  markedUnread: boolean;
  peerOnline: boolean;
  peerLastSeenAt?: string | null;
}

export interface Message {
  id: number;
  senderId: number;
  clientMessageId: string;
  body: string;
  hidden: boolean;
  createdAt: string;
  attachment?: MessageAttachment | null;
  sharedPostId?: number | null;
  sharedPost?: SharedPost | null;
  likes: number;
  liked: boolean;
}

export type ReportKind = "POST" | "COMMENT" | "MESSAGE";

export interface NetworkReport {
  id: number;
  kind: ReportKind;
  targetId: number;
  body?: string;
  reason: string;
  decision?: "HIDDEN" | "DISMISSED";
  reviewedBy?: number;
  reviewedAt?: string;
  createdAt: string;
}

export interface NetworkReportStats {
  pending: number;
  hidden: number;
  dismissed: number;
}

export interface ReportedContent {
  body: string;
  author: string;
  createdAt: string;
  hidden: boolean;
  visibility?: PostVisibility | null;
  attachments: PostAttachment[];
}

export function resolveSocialMediaUrl(url: string): string {
  if (!url) return "";
  if (url.startsWith("/api/")) return `${API_BASE_URL}${url}`;
  return url;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function networkApi(token: string) {
  const headers = authHeaders(token);
  const get = <T,>(path: string, params?: Record<string, string | number | undefined>) =>
    apiRequest<T>(`/api/${path}`, { headers, params });
  const write = <T = void,>(method: string, path: string, data?: unknown) =>
    apiRequest<T>(`/api/${path}`, {
      headers,
      method,
      body: data === undefined ? undefined : JSON.stringify(data),
    });

  return {
    access: () => get<{ enabled: boolean }>("social/access"),
    profile: (id: number) => get<Person>(`social/profiles/${id}`),
    people: (filter: string, search: string, before?: number) =>
      get<Person[]>("social/profiles", { filter, search, before }),
    profileCounts: () => get<ProfileCounts>("social/profiles/counts"),
    peoplePage: (filter: string, search: string, page: number, size: number) =>
      get<ProfilePage>("social/profiles/page", { filter, search, page, size }),
    blocks: () => get<Pick<Person, "id" | "name">[]>("social/blocks"),
    block: (id: number, on: boolean) => write(on ? "PUT" : "DELETE", `social/blocks/${id}`),
    connect: (id: number, action: "invite" | "accept" | "remove") =>
      action === "remove"
        ? write("DELETE", `social/connections/${id}`)
        : write("PUT", `social/connections/${id}/${action}`),

    posts: (scope: string, before?: number, search?: string, authorId?: number) =>
      get<Post[]>("social/posts", { scope, before, search: search || undefined, authorId }),
    post: (id: number) => get<Post>(`social/posts/${id}`),
    postHistory: (id: number) => get<PostRevision[]>(`social/posts/${id}/history`),
    create: (input: PostInput) => write<Post>("POST", "social/posts", input),
    edit: (id: number, input: PostInput) => write<Post>("PUT", `social/posts/${id}`, input),
    publishNow: (id: number) => write<Post>("POST", `social/posts/${id}/publish-now`),
    sharePost: (id: number, input?: SharePostInput) =>
      write<Post>("POST", `social/posts/${id}/share`, input ?? {}),
    remove: (id: number) => write("DELETE", `social/posts/${id}`),

    getDraft: async (): Promise<SavedDraft | null> =>
      (await get<SavedDraft | undefined>("social/draft")) ?? null,
    saveDraft: (input: PostInput) => write<SavedDraft>("PUT", "social/draft", input),
    deleteDraft: () => write("DELETE", "social/draft"),

    uploadMedia: async (file: File, kind: AttachmentKind): Promise<PostAttachment> => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 180_000);
      try {
        const response = await fetch(`${API_BASE_URL}/api/social/media`, {
          method: "POST",
          headers: {
            ...headers,
            "Accept-Language": getResolvedLanguage(),
          },
          body: formData,
          signal: controller.signal,
        });
        if (!response.ok) {
          const text = await response.text();
          let message = text || response.statusText;
          try {
            const parsed = JSON.parse(text) as { message?: string; error?: string };
            message = parsed.message || parsed.error || message;
          } catch {
            // Keep raw message.
          }
          throw new ApiError(message, response.status, response.statusText);
        }
        return (await response.json()) as PostAttachment;
      } finally {
        window.clearTimeout(timeoutId);
      }
    },

    like: (id: number, on: boolean) => write(on ? "PUT" : "DELETE", `social/posts/${id}/like`),
    savePost: (id: number, on: boolean) => write(on ? "PUT" : "DELETE", `social/posts/${id}/save`),
    comments: (id: number, before?: number) => get<Comment[]>(`social/posts/${id}/comments`, { before }),
    comment: (id: number, input: string | CommentInput) =>
      write<Comment>(
        "POST",
        `social/posts/${id}/comments`,
        typeof input === "string" ? { body: input } : input,
      ),
    likeComment: (id: number, on: boolean) =>
      write(on ? "PUT" : "DELETE", `social/comments/${id}/like`),
    report: (kind: ReportKind, targetId: number, reason: string) =>
      write("POST", "social/reports", { kind, targetId, reason }),
    reports: (reviewed: boolean, before?: number) =>
      get<NetworkReport[]>("social/reports", { reviewed: String(reviewed), before }),
    searchReports: (params: Record<string, string | number | undefined>) =>
      get<{ items: NetworkReport[]; total: number }>("social/reports/search", params),
    reportStats: () => get<NetworkReportStats>("social/reports/stats"),
    reportedContent: (id: number) => get<ReportedContent>(`social/reports/${id}/content`),
    review: (id: number, hide: boolean) =>
      write("PUT", `social/reports/${id}/${hide ? "hide" : "dismiss"}`),
    inbox: () => get<Conversation[]>("messaging/conversations"),
    open: (peer: number) => write<Conversation>("POST", `messaging/conversations/${peer}`),
    deleteConversation: (id: number) => write("DELETE", `messaging/conversations/${id}`),
    archiveConversation: (id: number, archived: boolean) =>
      write<Conversation>("PUT", `messaging/conversations/${id}/archive`, { archived }),
    muteConversation: (id: number, muted: boolean) =>
      write<Conversation>("PUT", `messaging/conversations/${id}/mute`, { muted }),
    pinConversation: (id: number, pinned: boolean) =>
      write<Conversation>("PUT", `messaging/conversations/${id}/pin`, { pinned }),
    setConversationReadState: (id: number, unread: boolean) =>
      write<Conversation>("PUT", `messaging/conversations/${id}/read-state`, { unread }),
    history: (id: number, before?: number, after?: number) =>
      get<Message[]>(`messaging/conversations/${id}/messages`, { before, after }),
    likeMessage: (id: number, on: boolean) =>
      write(on ? "PUT" : "DELETE", `messaging/messages/${id}/like`),
    uploadMessageMedia: async (file: File, kind: MessageAttachmentKind): Promise<MessageAttachment> => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 60_000);
      try {
        const response = await fetch(`${API_BASE_URL}/api/messaging/media`, {
          method: "POST",
          headers: {
            ...headers,
            "Accept-Language": getResolvedLanguage(),
          },
          body: formData,
          signal: controller.signal,
        });
        if (!response.ok) {
          const text = await response.text();
          let message = text || response.statusText;
          try {
            const parsed = JSON.parse(text) as { message?: string; error?: string };
            message = parsed.message || parsed.error || message;
          } catch {
            // Keep raw message.
          }
          throw new ApiError(message, response.status, response.statusText);
        }
        return (await response.json()) as MessageAttachment;
      } finally {
        window.clearTimeout(timeoutId);
      }
    },

    send: (
      id: number,
      body: string,
      clientMessageId: string,
      attachment?: MessageAttachment | null,
      sharedPostId?: number | null,
    ) =>
      write<Message>("POST", `messaging/conversations/${id}/messages`, {
        body,
        clientMessageId,
        attachment: attachment ?? undefined,
        sharedPostId: sharedPostId ?? undefined,
      }),
    read: (id: number, messageId: number) =>
      write("PUT", `messaging/conversations/${id}/read`, { messageId }),
  };
}
