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

export type ApiErrorMeta = {
  code?: string;
  rawMessage?: string;
  data?: Record<string, unknown>;
  overdueJobIds?: number[];
  overdueApplicationCount?: number;
  slaBlockThreshold?: number;
  retryAfterSeconds?: number;
  details?: Record<string, string>;
};

export class ApiError extends Error {
  readonly code?: string;
  readonly rawMessage?: string;
  readonly data?: Record<string, unknown>;
  readonly overdueJobIds?: number[];
  readonly overdueApplicationCount?: number;
  readonly slaBlockThreshold?: number;
  readonly retryAfterSeconds?: number;
  readonly details?: Record<string, string>;

  constructor(
    message: string,
    readonly status: number,
    readonly statusText: string,
    meta?: ApiErrorMeta,
  ) {
    super(message);
    this.name = "ApiError";
    if (meta) {
      this.code = meta.code;
      this.rawMessage = meta.rawMessage;
      this.data = meta.data;
      this.overdueJobIds = meta.overdueJobIds;
      this.overdueApplicationCount = meta.overdueApplicationCount;
      this.slaBlockThreshold = meta.slaBlockThreshold;
      this.retryAfterSeconds = meta.retryAfterSeconds;
      this.details = meta.details;
    }
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

export const isSlaPostingBlockedError = (error: unknown): error is ApiError =>
  isApiError(error) && error.status === 403 && error.code === "SLA_POSTING_BLOCKED";

async function parseErrorResponse(response: Response): Promise<{ message: string; meta: ApiErrorMeta }> {
  const retryAfterHeader = response.headers.get("Retry-After");
  const parsedRetryAfter = retryAfterHeader ? Number(retryAfterHeader) : Number.NaN;
  const retryAfterSeconds = Number.isFinite(parsedRetryAfter) && parsedRetryAfter > 0 ? parsedRetryAfter : undefined;

  const errorText = await response.text();
  if (!errorText) {
    return {
      message: "Unknown error",
      meta: { rawMessage: "Unknown error", retryAfterSeconds },
    };
  }

  try {
    const body = JSON.parse(errorText) as Record<string, unknown>;
    const rawMessage =
      (typeof body.message === "string" && body.message) ||
      (typeof body.error === "string" && body.error) ||
      errorText;
    const overdueJobIds = Array.isArray(body.overdueJobIds)
      ? body.overdueJobIds.map((item) => Number(item)).filter((item) => Number.isFinite(item))
      : undefined;
    const overdueApplicationCount =
      typeof body.overdueApplicationCount === "number" ? body.overdueApplicationCount : undefined;
    const slaBlockThreshold =
      typeof body.slaBlockThreshold === "number" ? body.slaBlockThreshold : undefined;
    const details =
      body.details && typeof body.details === "object" && !Array.isArray(body.details)
        ? (body.details as Record<string, string>)
        : undefined;

    return {
      message: rawMessage,
      meta: {
        code: typeof body.code === "string" ? body.code : undefined,
        rawMessage,
        data: body,
        overdueJobIds,
        overdueApplicationCount,
        slaBlockThreshold,
        retryAfterSeconds,
        details,
      },
    };
  } catch {
    return {
      message: errorText,
      meta: { rawMessage: errorText, retryAfterSeconds },
    };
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

    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    response = await fetch(buildUrl(path, params), {
      ...options,
      signal: controller.signal,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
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
    const { message, meta } = await parseErrorResponse(response);
    throw new ApiError(
      `API ${response.status} ${response.statusText}: ${message}`,
      response.status,
      response.statusText,
      meta,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}
