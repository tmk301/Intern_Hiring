import { Ban, CheckCircle2, CircleX, Clock3, TimerOff, type LucideIcon } from "lucide-react";
import type { OrderResponse, SubscriptionPlan } from "@/lib/api";

export const ORDER_HOLD_SECONDS = 15 * 60;

export const parseIsoToMillis = (dateStr?: string | null): number => {
  if (!dateStr) return 0;
  const trimmed = dateStr.trim();
  const hasTimezone = /[Zz]$|[+-]\d{2}(?::?\d{2})?$/.test(trimmed);
  const normalized = hasTimezone ? trimmed : `${trimmed}Z`;
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : Date.parse(trimmed) || 0;
};

export const getOrderExpiryTime = (order: OrderResponse | null): number => {
  if (!order) return 0;
  if (order.expiresAt) {
    return parseIsoToMillis(order.expiresAt);
  }
  if (order.orderCode) {
    const match = /^ORD-(\d{12,14})-/i.exec(order.orderCode);
    if (match) {
      const codeMillis = Number(match[1]);
      if (Number.isFinite(codeMillis) && codeMillis > 0) {
        return codeMillis + ORDER_HOLD_SECONDS * 1000;
      }
    }
  }
  return parseIsoToMillis(order.createdAt) + ORDER_HOLD_SECONDS * 1000;
};

export const getOrderRemainingSeconds = (
  order: OrderResponse | null,
  now = Date.now(),
): number => {
  const expiresAt = getOrderExpiryTime(order);
  if (!order || order.status !== "PENDING" || !Number.isFinite(expiresAt)) {
    return 0;
  }
  return Math.max(
    0,
    Math.min(ORDER_HOLD_SECONDS, Math.ceil((expiresAt - now) / 1000)),
  );
};

export const formatCountdown = (remainingSeconds: number): string =>
  `${Math.floor(remainingSeconds / 60)
    .toString()
    .padStart(2, "0")}:${(remainingSeconds % 60).toString().padStart(2, "0")}`;

export const purchaseButtonClassName =
  "h-auto min-h-12 w-full whitespace-normal rounded-lg border border-transparent bg-primary px-4 py-3 text-sm font-semibold leading-[1.45] text-primary-foreground shadow-none transition-colors duration-200 hover:bg-primary-dark";

export const purchaseOutlineButtonClassName =
  "border-primary/30 bg-background text-primary hover:border-primary hover:bg-primary/5";

export const purchaseIconTileClassName =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-primary/5 text-primary";

export const purchaseStatusBadgeClassName =
  "inline-flex items-center gap-[5px] whitespace-nowrap rounded-[5px] px-2 py-1 text-[11px] font-semibold [&>svg]:size-3";

export const ORDER_STATUS_META: Record<
  OrderResponse["status"],
  { className: string; icon: LucideIcon }
> = {
  COMPLETED: {
    className: "border border-emerald-200 bg-emerald-100 text-emerald-800",
    icon: CheckCircle2,
  },
  PENDING: {
    className: "border border-amber-200 bg-amber-100 text-amber-800",
    icon: Clock3,
  },
  EXPIRED: {
    className: "border border-orange-200 bg-orange-100 text-orange-800",
    icon: TimerOff,
  },
  CANCELLED: {
    className: "border border-red-200 bg-red-100 text-red-800",
    icon: Ban,
  },
  FAILED: {
    className: "border border-red-200 bg-red-100 text-red-800",
    icon: CircleX,
  },
};

export const FALLBACK_PLANS: SubscriptionPlan[] = [
  {
    id: 101,
    code: "CANDIDATE_MONTHLY",
    name: "Gói Hội viên Tháng",
    description: "",
    price: 30000,
    billingCycle: "MONTHLY",
    durationDays: 30,
    targetRole: "CANDIDATE",
  },
  {
    id: 102,
    code: "CANDIDATE_6M",
    name: "Gói Hội viên 6 Tháng (Mua 5 tặng 1)",
    description: "",
    price: 150000,
    billingCycle: "SEMI_ANNUAL",
    durationDays: 180,
    targetRole: "CANDIDATE",
  },
  {
    id: 201,
    code: "PARTNER_6M",
    name: "Gói Đối tác Doanh nghiệp 6 Tháng",
    description: "",
    price: 1490000,
    billingCycle: "SEMI_ANNUAL",
    durationDays: 180,
    targetRole: "RECRUITER",
  },
  {
    id: 202,
    code: "PARTNER_YEARLY",
    name: "Gói Đối tác Doanh nghiệp Năm",
    description: "",
    price: 2490000,
    billingCycle: "YEARLY",
    durationDays: 365,
    targetRole: "RECRUITER",
  },
];

export const PAYMENT_CARD_BRANDS = [
  { name: "Visa", logo: "visa" },
  { name: "Mastercard", logo: "mastercard" },
  { name: "JCB", logo: "jcb" },
  { name: "AMEX", logo: "amex" },
] as const;

export const CANDIDATE_BENEFIT_KEYS = [
  "candidateCvQuotaBenefit",
  "candidateProofQuotaBenefit",
  "candidateMockVivaBenefit",
  "candidateFitCheckBenefit",
  "durationBenefit",
  "renewalBenefit",
] as const;

export const PARTNER_BENEFIT_KEYS = [
  "partnerJobQuotaBenefit",
  "partnerAiUnlimitedBenefit",
  "partnerAiMicroTaskBenefit",
  "partnerCompareExportBenefit",
  "partnerTemplatesBenefit",
  "partnerRenewalBenefit",
] as const;
