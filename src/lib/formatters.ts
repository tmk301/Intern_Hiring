import { getResolvedLanguage, normalizeLanguage } from "@/lib/i18n";

export const getAppLocale = (language?: string | null): "vi-VN" | "en-US" =>
  normalizeLanguage(language ?? getResolvedLanguage()) === "en" ? "en-US" : "vi-VN";

export const getErrorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export const formatDateOnly = (value?: string | number | Date | null, language?: string | null): string => {
  if (value === null || value === undefined || value === "") return "-";
  const locale = getAppLocale(language);

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [year, month, day] = value.slice(0, 10).split("-").map(Number);
    if (year && month && day) {
      return new Date(year, month - 1, day).toLocaleDateString(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    }
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
};

export const formatDateTime = (value?: string | number | Date | null, language?: string | null): string => {
  if (value === null || value === undefined || value === "") return "-";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(getAppLocale(language));
};

export const formatNumber = (value: number, language?: string | null): string =>
  new Intl.NumberFormat(getAppLocale(language), { maximumFractionDigits: 0 }).format(value);

export const formatCurrency = (amount: number, currency = "VND", language?: string | null): string =>
  new Intl.NumberFormat(getAppLocale(language), {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);

export const parseJsonArray = <T,>(value?: string | null): T[] => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
};

export const parseJsonValue = (value?: string | null): unknown => {
  if (!value) return null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
};

export const getTimeValue = (value?: string | null): number | null => {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
};

export const compareNullable = (
  first: string | number | null,
  second: string | number | null,
  direction: "asc" | "desc",
): number => {
  if (first === null && second === null) return 0;
  if (first === null) return 1;
  if (second === null) return -1;

  const compare =
    typeof first === "number" && typeof second === "number"
      ? first - second
      : String(first).localeCompare(String(second), undefined, {
          sensitivity: "base",
          numeric: true,
        });

  return direction === "asc" ? compare : -compare;
};

const COMPANY_SIZE_KEYS: Record<string, string> = {
  "1": "recruiterVerification.companySizes.micro",
  "2": "recruiterVerification.companySizes.small",
  "3": "recruiterVerification.companySizes.medium",
  "4": "recruiterVerification.companySizes.large",
};

export const formatCompanySize = (
  value: string | null | undefined,
  translate: (key: string) => string,
): string => {
  if (!value) return "-";
  const trimmed = value.trim();
  const code = trimmed.split(" - ")[0]?.trim();
  const translationKey = code ? COMPANY_SIZE_KEYS[code] : undefined;
  return translationKey ? translate(translationKey) : trimmed;
};

export const formatCountdownSeconds = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

export const formatResponseHours = (
  hours: number | null | undefined,
  translate: (key: string, options?: Record<string, unknown>) => string,
): string => {
  if (hours === null || hours === undefined || !Number.isFinite(hours)) {
    return translate("sla.badge.noData");
  }
  if (hours < 24) {
    const rounded = Math.max(0.1, Math.round(hours * 10) / 10);
    return translate("sla.badge.avgResponseHours", { hours: rounded });
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return translate("sla.badge.avgResponseDays", { days });
};

export type SlaRemainingInfo = {
  isOverdue: boolean;
  isDueSoon: boolean;
  hoursRemaining: number;
  daysRemaining: number;
};

export const getSlaRemainingInfo = (deadlineAt?: string | null): SlaRemainingInfo | null => {
  if (!deadlineAt) return null;
  const deadlineMs = new Date(deadlineAt).getTime();
  if (Number.isNaN(deadlineMs)) return null;
  const diffMs = deadlineMs - Date.now();
  const isOverdue = diffMs <= 0;
  const hoursRemaining = isOverdue ? 0 : Math.max(1, Math.ceil(diffMs / 3600000));
  const daysRemaining = isOverdue ? 0 : Math.ceil(diffMs / 86400000);
  return {
    isOverdue,
    isDueSoon: !isOverdue && diffMs <= 24 * 3600000,
    hoursRemaining,
    daysRemaining,
  };
};

export function stripMarkdownToPlainText(markdown: string): string {
  if (!markdown) return "";
  return markdown
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[^\n]*\n?/g, "").trim())
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[ \t]{0,3}#{1,6}\s+/gm, "")
    .replace(/^[ \t]*>\s?/gm, "")
    .replace(/^[ \t]*([-*_]){3,}\s*$/gm, "")
    .replace(/^[ \t]*([-*+]|\d+\.)\s+/gm, "• ")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
