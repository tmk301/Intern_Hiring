import { endGlobalLoading, startGlobalLoading } from "@/lib/globalLoading";
import { getResolvedLanguage } from "@/lib/i18n";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://localhost:8080";

export type RequestOptions = RequestInit & {
  params?: Record<string, string | number | boolean | undefined | null>;
  timeoutMs?: number;
  globalLoading?: boolean;
};

export type PageResponse<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
};

const DEFAULT_REQUEST_TIMEOUT_MS = 15000;

function buildUrl(path: string, params?: RequestOptions["params"]) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    });
  }

  return url.toString();
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly statusText: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

async function readErrorMessage(response: Response) {
  const errorText = await response.text();
  if (!errorText) return "Unknown error";

  try {
    const body = JSON.parse(errorText) as { message?: string; error?: string };
    return body.message || body.error || errorText;
  } catch {
    return errorText;
  }
}

export function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export async function apiRequest<T>(
  path: string,
  { params, headers, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal, globalLoading = false, ...options }: RequestOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  const shouldUseGlobalLoading = Boolean(globalLoading);

  signal?.addEventListener("abort", () => controller.abort(), { once: true });

  let response: Response;
  try {
    if (shouldUseGlobalLoading) startGlobalLoading();

    response = await fetch(buildUrl(path, params), {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": getResolvedLanguage(),
        ...headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("API request timed out. Please check the backend connection.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
    if (shouldUseGlobalLoading) endGlobalLoading();
  }

  if (!response.ok) {
    const message = await readErrorMessage(response);
    throw new ApiError(`API ${response.status} ${response.statusText}: ${message}`, response.status, response.statusText);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
