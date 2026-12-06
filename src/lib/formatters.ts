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
