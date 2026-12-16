import { apiRequest, authHeaders } from "@/api/client";

export type PlanTargetRole = "CANDIDATE" | "RECRUITER";

export type SubscriptionPlan = {
  id: number;
  code: string;
  name: string;
  description: string;
  price: number;
  billingCycle: "MONTHLY" | "QUARTERLY" | "SEMI_ANNUAL" | "YEARLY";
  durationDays: number;
  targetRole?: PlanTargetRole;
};

export type OrderResponse = {
  id: number;
  orderCode: string;
  planId: number;
  planName: string;
  amount: number;
  currency: string;
  status: "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED" | "EXPIRED";
  paymentMethod: string;
  transactionId?: string;
  createdAt: string;
  expiresAt?: string | null;
  completedAt?: string;
};

export type UserSubscriptionResponse = {
  id: number;
  planCode: string;
  planName: string;
  billingCycle: string;
  targetRole?: PlanTargetRole;
  startDate: string;
  endDate: string;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED";
  active: boolean;
};

export type CreateOrderPayload = {
  planId: number;
  paymentMethod?: string;
};

export type SimulatePaymentPayload = {
  orderCode: string;
  success: boolean;
};

export type StripeSessionResponse = {
  sessionId: string;
  checkoutUrl: string;
  orderCode: string;
  amount: number;
  currency: string;
  publishableKey?: string;
};

export type CreateStripeSessionPayload = {
  planId: number;
  successUrl?: string;
  cancelUrl?: string;
};

export const purchaseApi = {
  getStripeConfig: () => apiRequest<{ publishableKey: string }>("/api/purchases/stripe/config"),

  createStripeCheckoutSession: (token: string, payload: CreateStripeSessionPayload) =>
    apiRequest<StripeSessionResponse>("/api/purchases/stripe/create-checkout-session", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    }),

  verifyStripeSession: (token: string, sessionId: string) =>
    apiRequest<OrderResponse>("/api/purchases/stripe/verify-session", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify({ sessionId }),
    }),

  cancelOrder: (token: string, orderCode: string) =>
    apiRequest<OrderResponse>(`/api/purchases/${encodeURIComponent(orderCode)}/cancel`, {
      method: "POST",
      headers: authHeaders(token),
    }),

  getPlans: (targetRole?: PlanTargetRole) =>
    apiRequest<SubscriptionPlan[]>("/api/subscription-plans", {
      params: targetRole ? { targetRole } : undefined,
    }),

  checkout: (token: string, payload: CreateOrderPayload) =>
    apiRequest<OrderResponse>("/api/purchases/checkout", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    }),

  simulatePayment: (token: string, payload: SimulatePaymentPayload) =>
    apiRequest<OrderResponse>("/api/purchases/simulate-payment", {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    }),

  getMyOrders: (token: string) =>
    apiRequest<OrderResponse[]>("/api/purchases/my-orders", {
      headers: authHeaders(token),
    }),

  getMySubscription: (token: string) =>
    apiRequest<UserSubscriptionResponse | null>("/api/purchases/my-subscription", {
      headers: authHeaders(token),
    }),
};
