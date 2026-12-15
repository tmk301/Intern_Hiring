import { apiRequest, authHeaders } from "./client";

export type Relation = "SELF" | "NONE" | "OUTGOING" | "INCOMING" | "CONNECTED";
export interface Person {
  id: number;
  name: string;
  avatarUrl?: string;
  themeColor?: string;
  isMember?: boolean;
  companyId?: number;
  company?: string;
  role: string;
  headline: string;
  bio: string;
  relation: Relation;
}
export interface Post {
  id: number;
  authorId: number;
  name: string;
  avatarUrl?: string;
  headline: string;
  body: string;
  createdAt: string;
  sharedJob: boolean;
  jobId?: number;
  jobTitle?: string;
  company?: string;
  likes: number;
  liked: boolean;
  comments: number;
}
export interface Comment { id: number; authorId: number; name: string; avatarUrl?: string; body: string; createdAt: string }
export interface Conversation { id: number; peerId: number; name: string; avatarUrl?: string; writable: boolean; unread: number; lastId: number }
export interface Message { id: number; senderId: number; clientMessageId: string; body: string; hidden: boolean; createdAt: string }
export type ReportKind = "POST" | "COMMENT" | "MESSAGE";
export interface NetworkReport {
  id: number; kind: ReportKind; targetId: number; body?: string; reason: string;
  decision?: "HIDDEN" | "DISMISSED"; reviewedBy?: number; reviewedAt?: string;
}
export function networkApi(token: string) {
  const headers = authHeaders(token);
  const get = <T,>(path: string, params?: Record<string, string | number | undefined>) =>
    apiRequest<T>(`/api/${path}`, { headers, params });
  const write = <T = void,>(method: string, path: string, data?: unknown) =>
    apiRequest<T>(`/api/${path}`, { headers, method, body: data === undefined ? undefined : JSON.stringify(data) });
  return {
    access: () => get<{enabled: boolean}>("social/access"),
    me: () => get<Person>("social/me"),
    profile: (id: number) => get<Person>(`social/profiles/${id}`),
    people: (filter: string, search: string, before?: number) => get<Person[]>("social/profiles", { filter, search, before }),
    blocks: () => get<Pick<Person,"id"|"name">[]>("social/blocks"),
    block: (id: number, on: boolean) => write(on ? "PUT" : "DELETE", `social/blocks/${id}`),
    connect: (id: number, action: "invite"|"accept"|"remove") => action === "remove"
      ? write("DELETE", `social/connections/${id}`) : write("PUT", `social/connections/${id}/${action}`),
    posts: (scope: string, before?: number, search?: string, authorId?: number) =>
      get<Post[]>("social/posts", { scope, before, search: search || undefined, authorId }),
    post: (id: number) => get<Post>(`social/posts/${id}`),
    create: (body: string, jobId?: number) => write<Post>("POST","social/posts",{body, jobId}),
    edit: (id: number, body: string) => write<Post>("PUT",`social/posts/${id}`,{body}),
    remove: (id: number) => write("DELETE",`social/posts/${id}`),
    like: (id: number, on: boolean) => write(on ? "PUT" : "DELETE", `social/posts/${id}/like`),
    comments: (id: number, before?: number) => get<Comment[]>(`social/posts/${id}/comments`,{before}),
    comment: (id: number, body: string) => write<Comment>("POST",`social/posts/${id}/comments`,{body}),
    report: (kind: ReportKind, targetId: number, reason: string) => write("POST","social/reports",{kind,targetId,reason}),
    reports: (reviewed: boolean, before?: number) => get<NetworkReport[]>("social/reports",{reviewed:String(reviewed),before}),
    review: (id: number, hide: boolean) => write("PUT",`social/reports/${id}/${hide ? "hide" : "dismiss"}`),
    inbox: () => get<Conversation[]>("messaging/conversations"),
    open: (peer: number) => write<Conversation>("POST",`messaging/conversations/${peer}`),
    history: (id: number, before?: number, after?: number) => get<Message[]>(`messaging/conversations/${id}/messages`,{before,after}),
    send: (id: number, body: string, clientMessageId: string) =>
      write<Message>("POST",`messaging/conversations/${id}/messages`,{body,clientMessageId}),
    read: (id: number, messageId: number) => write("PUT",`messaging/conversations/${id}/read`,{messageId}),
  };
}
