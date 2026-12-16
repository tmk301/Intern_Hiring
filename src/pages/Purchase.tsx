import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronDown,
  Clock3,
  Crown,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { isAdminRole, isCandidateRole, isModeratorRole, isRecruiterRole } from "@/lib/roles";
import {
  purchaseApi,
  isUserMember,
  type PlanTargetRole,
  type SubscriptionPlan,
  type OrderResponse,
  type UserSubscriptionResponse,
} from "@/lib/api";
import { formatCurrency, getAppLocale, getErrorMessage } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import {
  FALLBACK_PLANS,
  formatCountdown,
  getOrderExpiryTime,
  getOrderRemainingSeconds,
  parseIsoToMillis,
  purchaseIconTileClassName,
  purchaseStatusBadgeClassName,
} from "@/features/purchase/purchaseUtils";
import { PlanCardsSection } from "@/features/purchase/PlanCardsSection";
import { OrderHistoryTable } from "@/features/purchase/OrderHistoryTable";
import { PurchaseCheckout } from "@/features/purchase/PurchaseCheckout";
import { PurchaseSuccess } from "@/features/purchase/PurchaseSuccess";
import { LoadingScreen } from "@/components/ui/LoadingScreen";

const STEPS = ["PLANS", "CHECKOUT", "SUCCESS"] as const;

export const Purchase = () => {
  const { user, token, refreshUser, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const { t, i18n } = useTranslation(undefined, { keyPrefix: "purchase" });
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const returnStatus = searchParams.get("status");
  const verifiedSession = useRef<string | null>(null);
  const handledCancelRef = useRef(false);
  const loadedForTokenRef = useRef<string | undefined>(undefined);
  const initialRequestId = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [audienceOverride, setAudienceOverride] = useState<PlanTargetRole | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [processing, setProcessing] = useState(false);
  const [verifyingSession, setVerifyingSession] = useState(false);
  const [cancellingOrderCode, setCancellingOrderCode] = useState<string | null>(null);
  const [clockTime, setClockTime] = useState(() => Date.now());
  const [activeSubscription, setActiveSubscription] =
    useState<UserSubscriptionResponse | null>(null);
  const [myOrders, setMyOrders] = useState<OrderResponse[]>([]);
  const [step, setStep] = useState<"PLANS" | "CHECKOUT" | "SUCCESS">("PLANS");

  const orderExpiresAt = getOrderExpiryTime(order);
  const orderStatus = order?.status;
  const remainingSeconds = getOrderRemainingSeconds(order, clockTime);
  const isOrderExpired =
    orderStatus === "EXPIRED" ||
    (orderStatus === "PENDING" && remainingSeconds === 0);
  const countdown = formatCountdown(remainingSeconds);

  const locale = getAppLocale(i18n.resolvedLanguage);
  const hasMember = isUserMember(user);
  const isRecruiterUser = isRecruiterRole(user?.role);
  const isCandidateUser = isCandidateRole(user?.role);
  const requestedAudienceParam = searchParams.get("audience");
  const requestedAudience: PlanTargetRole | null =
    requestedAudienceParam === "RECRUITER"
      ? "RECRUITER"
      : requestedAudienceParam === "CANDIDATE"
        ? "CANDIDATE"
        : null;
  const canSwitchAudience = !isRecruiterUser;
  const activeAudience: PlanTargetRole = isRecruiterUser
    ? "RECRUITER"
    : audienceOverride ?? requestedAudience ?? "CANDIDATE";
  const isPartnerView = activeAudience === "RECRUITER";
  const visiblePlans = plans.filter((p) => (p.targetRole ?? "CANDIDATE") === activeAudience);
  const expiry = user?.memberExpireAt || activeSubscription?.endDate;
  const daysRemaining = expiry
    ? Math.max(0, Math.ceil((parseIsoToMillis(expiry) - Date.now()) / 86400000))
    : null;
  const selectedPlan = plans.find(
    (plan) => plan.id === (order?.planId ?? selectedPlanId),
  );

  const formatPrice = (amount: number) =>
    formatCurrency(amount, "VND", i18n.resolvedLanguage);

  const formatDate = (value: string) => {
    const millis = parseIsoToMillis(value);
    return new Date(millis > 0 ? millis : value).toLocaleDateString(locale);
  };

  const planName = (plan: SubscriptionPlan) =>
    t(`planNames.${plan.code}`, { defaultValue: plan.name });

  const orderPlanName = (item: OrderResponse) => {
    const plan = plans.find((candidate) => candidate.id === item.planId);
    return plan ? planName(plan) : item.planName;
  };

  const fetchInitialData = useCallback(async (options?: { silent?: boolean }) => {
    const requestId = ++initialRequestId.current;
    if (!options?.silent) {
      setLoading(true);
    }
    const [planResult, subscriptionResult, ordersResult] =
      await Promise.allSettled([
        purchaseApi.getPlans(),
        token ? purchaseApi.getMySubscription(token) : Promise.resolve(null),
        token ? purchaseApi.getMyOrders(token) : Promise.resolve([]),
      ]);
    if (requestId !== initialRequestId.current) return;
    const livePlans =
      planResult.status === "fulfilled" && planResult.value?.length
        ? planResult.value
        : null;
    const nextPlans = livePlans ?? FALLBACK_PLANS;
    setPlans(nextPlans);
    setUsingFallback(!livePlans);
    setSelectedPlanId((current) =>
      nextPlans.some((plan) => plan.id === current) ? current : nextPlans[0].id,
    );
    if (subscriptionResult.status === "fulfilled") {
      setActiveSubscription(subscriptionResult.value);
    }
    if (ordersResult.status === "fulfilled") {
      setMyOrders(ordersResult.value);
    }
    loadedForTokenRef.current = token ?? "__anon__";
    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (isAuthLoading || verifyingSession) return;
    if (sessionId && token && verifiedSession.current !== sessionId) return;
    const tokenKey = token ?? "__anon__";
    if (loadedForTokenRef.current === tokenKey) return;
    void fetchInitialData();
    return () => {
      initialRequestId.current += 1;
    };
  }, [fetchInitialData, isAuthLoading, sessionId, token, verifyingSession]);

  useEffect(() => {
    if (step !== "CHECKOUT" || orderStatus !== "PENDING") return;
    let intervalId: number | undefined;
    const updateClock = () => {
      const now = Date.now();
      setClockTime(now);
      if (now >= orderExpiresAt) window.clearInterval(intervalId);
    };
    updateClock();
    if (Date.now() < orderExpiresAt) {
      intervalId = window.setInterval(updateClock, 1000);
    }
    window.addEventListener("focus", updateClock);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", updateClock);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, [step, orderStatus, orderExpiresAt]);

  useEffect(() => {
    if (step !== "PLANS") headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (sessionId && token && verifiedSession.current !== sessionId) {
      verifiedSession.current = sessionId;
      const verify = async () => {
        setVerifyingSession(true);
        setProcessing(true);
        try {
          const completedOrder = await purchaseApi.verifyStripeSession(
            token,
            sessionId,
          );
          if (completedOrder.status !== "COMPLETED") {
            throw new Error(t("verificationError"));
          }
          await Promise.all([refreshUser(), fetchInitialData({ silent: true })]);
          setOrder(completedOrder);
          setStep("SUCCESS");
          toast.success(t("paymentActivated"));
        } catch (error) {
          toast.error(getErrorMessage(error, t("verificationError")));
          await fetchInitialData({ silent: true });
        } finally {
          setProcessing(false);
          setVerifyingSession(false);
          navigate("/purchase", { replace: true });
        }
      };
      void verify();
    } else if (
      sessionId &&
      !isAuthLoading &&
      !token &&
      verifiedSession.current !== sessionId
    ) {
      verifiedSession.current = sessionId;
      toast.info(t("loginRequired"));
      navigate("/purchase", { replace: true });
    } else if (returnStatus === "cancelled" && !handledCancelRef.current) {
      handledCancelRef.current = true;
      toast.info(t("paymentCancelled"));
      navigate("/purchase", { replace: true });
    }
  }, [
    sessionId,
    returnStatus,
    token,
    isAuthLoading,
    refreshUser,
    fetchInitialData,
    navigate,
    t,
  ]);

  const handleStartCheckout = async (planId: number) => {
    if (!isAuthenticated || !token) {
      toast.info(t("loginRequired"));
      navigate("/login");
      return;
    }
    setSelectedPlanId(planId);
    setLoading(true);
    try {
      const newOrder = await purchaseApi.checkout(token, {
        planId,
        paymentMethod: "STRIPE",
      });
      setOrder(newOrder);
      setStep("CHECKOUT");
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch (error) {
      toast.error(getErrorMessage(error, t("checkoutError")));
    } finally {
      setLoading(false);
    }
  };

  const handleStripeCheckout = async () => {
    if (!token || !order) return;
    if (getOrderRemainingSeconds(order) === 0) {
      setClockTime(Date.now());
      toast.info(t("orderExpiredDescription"));
      return;
    }
    setProcessing(true);
    toast.loading(t("connectingStripe"), { id: "stripe-init" });
    try {
      const response = await purchaseApi.createStripeCheckoutSession(token, {
        planId: order.planId ?? selectedPlanId,
        successUrl: `${window.location.origin}/purchase`,
        cancelUrl: `${window.location.origin}/purchase`,
      });
      if (!response?.checkoutUrl) throw new Error(t("checkoutError"));
      window.location.href = response.checkoutUrl;
    } catch (error) {
      toast.error(getErrorMessage(error, t("checkoutError")));
      setProcessing(false);
    } finally {
      toast.dismiss("stripe-init");
    }
  };

  const handleResumeOrder = (item: OrderResponse) => {
    setOrder(item);
    setSelectedPlanId(item.planId);
    setStep("CHECKOUT");
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const handleCancelOrder = async (orderCode: string) => {
    if (!token) return;
    setProcessing(true);
    setCancellingOrderCode(orderCode);
    try {
      const cancelledOrder = await purchaseApi.cancelOrder(token, orderCode);
      if (cancelledOrder.status !== "CANCELLED") throw new Error(t("cancelError"));
      if (order?.orderCode === orderCode) {
        setOrder(null);
        setStep("PLANS");
      }
      toast.success(t("orderCancelled"));
      await fetchInitialData();
    } catch (error) {
      toast.error(getErrorMessage(error, t("cancelError")));
    } finally {
      setProcessing(false);
      setCancellingOrderCode(null);
    }
  };

  const handleBackToPlans = () => {
    setStep("PLANS");
    void fetchInitialData();
  };

  const busy = loading || processing;
  const paymentUnavailable = busy || isOrderExpired;
  const stepIndex = STEPS.indexOf(step);
  const isVerifyingReturn =
    Boolean(sessionId) &&
    step !== "SUCCESS" &&
    (isAuthLoading ||
      verifyingSession ||
      (Boolean(token) && verifiedSession.current !== sessionId));

  if (!isAuthLoading && isAuthenticated && (isAdminRole(user?.role) || isModeratorRole(user?.role))) {
    return <Navigate to={isAdminRole(user?.role) ? "/admin" : "/moderator"} replace />;
  }

  if (isVerifyingReturn) {
    return (
      <div className="fixed inset-0 z-[100]">
        <LoadingScreen
          config={{ message: t("verifyingPayment") }}
          label={t("verifyingPayment")}
        />
      </div>
    );
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-background font-sans text-[15px] leading-[1.6] text-foreground [&_:focus-visible]:outline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-primary [&_button:disabled]:cursor-wait [&_button:disabled]:opacity-50 motion-reduce:[&_*]:!animate-none motion-reduce:[&_*]:!transition-none">
      <div className="mx-auto w-[calc(100%-36px)] max-w-[1120px] max-[374px]:w-[calc(100%-28px)] md:w-[calc(100%-64px)]">
        <header
          className={cn(
            "relative isolate overflow-hidden px-1.5 pb-[30px] pt-[38px] text-center md:px-6 md:pb-[42px] md:pt-[57px] [&>h1]:my-5 [&>h1]:text-[clamp(40px,5vw,62px)] [&>h1]:font-extrabold [&>h1]:leading-[1.16] [&>h1]:tracking-[-0.05em] max-md:[&>h1]:text-[clamp(33px,7.6vw,48px)] [&>h1>span]:relative [&>h1>span]:text-primary [&>h1>span]:after:absolute [&>h1>span]:after:-bottom-2.5 [&>h1>span]:after:left-[calc(50%-32px)] [&>h1>span]:after:h-1 [&>h1>span]:after:w-16 [&>h1>span]:after:rounded-sm [&>h1>span]:after:bg-accent [&>h1>span]:after:content-[''] [&>p]:mx-auto [&>p]:mt-[25px] [&>p]:max-w-[560px] [&>p]:text-pretty [&>p]:text-base [&>p]:leading-[1.7] [&>p]:text-muted-foreground max-md:[&>p]:max-w-[440px] max-md:[&>p]:text-sm",
            step !== "PLANS" &&
              "md:pb-8 md:pt-9 [&>h1]:text-[clamp(34px,4vw,46px)]",
          )}
        >
          <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.14em] text-primary-dark md:text-xs [&>svg]:size-[19px] [&>svg]:text-yellow-700">
            <Crown className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />{" "}
            {t(isPartnerView ? "partnerBrandEyebrow" : "memberBrandEyebrow")}
          </span>
          <h1
            className="text-balance font-bold leading-tight tracking-tight"
            ref={headingRef}
            tabIndex={-1}
          >
            {t(
              step === "PLANS"
                ? isPartnerView
                  ? "partnerHeroTitle"
                  : "heroTitle"
                : step === "CHECKOUT"
                  ? "checkoutTitle"
                  : "successTitle",
            )}
            <br />
            <span>
              {t(
                step === "PLANS"
                  ? isPartnerView
                    ? "partnerHeroHighlight"
                    : "heroHighlight"
                  : step === "CHECKOUT"
                    ? isPartnerView
                      ? "partnerCheckoutHighlight"
                      : "checkoutHighlight"
                    : "successHighlight",
              )}
            </span>
          </h1>
          <p>
            {t(
              step === "PLANS"
                ? isPartnerView
                  ? "partnerHeroDescription"
                  : "heroDescription"
                : step === "CHECKOUT"
                  ? "checkoutDescription"
                  : "successDescription",
            )}
          </p>
          {step === "PLANS" && (
            <a
              className="mt-3 inline-flex min-h-11 items-center justify-center gap-2.5 text-sm font-semibold text-primary [&>svg]:size-4 [&>svg]:transition-transform [&>svg]:duration-200 hover:[&>svg]:translate-x-1 motion-reduce:hover:[&>svg]:translate-x-0"
              href="#member-plans"
            >
              {t("explorePlans")}
              <ArrowRight className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
            </a>
          )}
          <span
            className="pointer-events-none absolute -z-10 size-[170px] -rotate-[22deg] rounded-[40px] border border-primary/10 after:absolute after:inset-[22px] after:rounded-[28px] after:border after:border-primary/10 after:content-[''] max-md:size-[110px] max-md:opacity-65 -left-[66px] top-[110px] max-md:-left-[90px]"
            aria-hidden="true"
          />
          <span
            className="pointer-events-none absolute -z-10 size-[170px] -rotate-[22deg] rounded-[40px] border border-primary/10 after:absolute after:inset-[22px] after:rounded-[28px] after:border after:border-primary/10 after:content-[''] max-md:size-[110px] max-md:opacity-65 -right-[60px] top-[45px] rotate-[24deg] bg-primary/[0.03] max-md:-right-[90px]"
            aria-hidden="true"
          />
        </header>

        <ol
          className="mx-auto mb-8 flex w-full max-w-[660px] list-none items-center justify-between border-y border-border py-4 md:mb-12 md:justify-center md:py-5 [&>li+li]:before:hidden md:[&>li+li]:before:mx-3 md:[&>li+li]:before:block md:[&>li+li]:before:h-px md:[&>li+li]:before:w-[38px] md:[&>li+li]:before:bg-border md:[&>li+li]:before:content-['']"
          aria-label={t("purchaseProgress")}
        >
          {STEPS.map((item, index) => (
            <li
              key={item}
              data-active={index <= stepIndex}
              className={cn(
                "group/step flex items-center gap-1.5 text-[10px] md:gap-[9px] md:text-[13px] max-[374px]:flex-col max-[374px]:text-[9px]",
                index <= stepIndex
                  ? "font-semibold text-primary"
                  : "text-muted-foreground",
              )}
              aria-current={step === item ? "step" : undefined}
            >
              <span className="inline-flex size-[23px] items-center justify-center rounded-full border border-border text-[9px] font-bold tabular-nums md:size-[27px] md:text-[11px] [&>svg]:size-3.5 group-data-[active=true]/step:border-primary group-data-[active=true]/step:bg-primary group-data-[active=true]/step:text-primary-foreground">
                {index < stepIndex ? (
                  <Check className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                ) : (
                  `0${index + 1}`
                )}
              </span>
              <span>{t(`step${index + 1}`)}</span>
            </li>
          ))}
        </ol>

        {hasMember && step === "PLANS" && (
          <section
            className="mb-9 flex flex-wrap items-center justify-between gap-5 rounded-xl border border-primary/20 border-l-[3px] border-l-primary bg-primary/[0.03] p-5 md:gap-6 md:p-6 [&_h2]:text-base [&_h2]:tracking-[-0.02em] md:[&_h2]:text-lg [&_p]:mt-[5px] [&_p]:text-xs [&_p]:text-slate-600 [&_p]:[overflow-wrap:anywhere]"
            aria-labelledby="current-membership-title"
          >
            <div className="flex min-w-0 items-start gap-3 md:items-center md:gap-[15px]">
              <span className={purchaseIconTileClassName}>
                <BadgeCheck className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
              </span>
              <div>
                <span className="mb-2 block text-[10px] font-bold leading-normal tracking-[0.13em] text-primary">
                  {t(isPartnerView ? "yourPartner" : "yourMembership")}
                </span>
                <h2
                  className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
                  id="current-membership-title"
                >
                  {t(isPartnerView ? "partnerActive" : "membershipActive")}
                </h2>
                <p>{user?.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 md:gap-6 [&>div]:grid [&>div]:gap-[3px] [&>div]:text-xs [&>div>span]:text-slate-600 [&_strong]:text-[13px]">
              <div>
                <span>{t("currentPlan")}</span>
                <strong>
                  {activeSubscription
                    ? t(`planNames.${activeSubscription.planCode}`, {
                        defaultValue: activeSubscription.planName,
                      })
                    : (() => {
                        const latestCompletedOrder = myOrders.find((item) => item.status === "COMPLETED");
                        return latestCompletedOrder
                          ? orderPlanName(latestCompletedOrder)
                          : t(isPartnerView ? "partnerBrandEyebrow" : "memberBrandEyebrow");
                      })()}
                </strong>
              </div>
              <div>
                <span>{t("expiresOn")}</span>
                <strong>{expiry ? formatDate(expiry) : t("unlimited")}</strong>
              </div>
              {daysRemaining !== null && (
                <span
                  className={cn(
                    purchaseStatusBadgeClassName,
                    "bg-emerald-50 text-emerald-700",
                  )}
                >
                  <Clock3 className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                  {t("daysRemaining", { count: daysRemaining })}
                </span>
              )}
            </div>
          </section>
        )}

        {step === "PLANS" && (
          <>
            {isCandidateUser && isPartnerView && (
              <div className="mb-6 flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/[0.04] p-4 text-sm text-slate-800">
                <BadgeCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-primary-dark">{t("partnerUpgradeNoticeTitle")}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{t("partnerUpgradeNoticeDescription")}</p>
                </div>
              </div>
            )}

            <PlanCardsSection
              plans={visiblePlans}
              audience={activeAudience}
              canSwitchAudience={canSwitchAudience}
              onAudienceChange={setAudienceOverride}
              selectedPlanId={selectedPlanId}
              loading={loading}
              busy={busy}
              usingFallback={usingFallback}
              hasMember={hasMember}
              activeSubscription={activeSubscription}
              formatPrice={formatPrice}
              planName={planName}
              onRetry={() => void fetchInitialData()}
              onStartCheckout={(planId) => void handleStartCheckout(planId)}
            />

            <section
              className="mt-10 grid grid-cols-1 gap-[26px] rounded-xl border border-border bg-primary/[0.03] p-6 md:mt-16 md:grid-cols-3 md:gap-6 md:p-8 lg:grid-cols-[1.2fr_1fr_1fr_1fr] lg:gap-8 [&_h2]:text-[25px] lg:[&_h2]:whitespace-pre-line"
              aria-labelledby="benefits-title"
            >
              <div className="md:col-span-3 lg:col-span-1 [&>p]:mt-3 [&>p]:text-[13px] [&>p]:text-slate-600">
                <span className="mb-2 block text-[10px] font-bold leading-normal tracking-[0.13em] text-primary">
                  {t(isPartnerView ? "partnerBenefitsEyebrow" : "benefitsEyebrow")}
                </span>
                <h2
                  className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
                  id="benefits-title"
                >
                  {t(isPartnerView ? "partnerBenefitsTitle" : "benefitsTitle")}
                </h2>
                <p>{t("benefitsDescription")}</p>
              </div>
              <div className="relative pl-[52px] md:pl-0 [&>span]:absolute [&>span]:left-0 [&>span]:top-0 [&>span]:mb-3.5 [&>span]:size-9 [&>span]:rounded-lg [&>span]:border [&>span]:border-border [&>span]:bg-background md:[&>span]:static [&_svg]:size-[18px] [&>h3]:mb-[9px] [&>h3]:text-[15px] [&>h3]:tracking-[-0.02em] [&>p]:text-[13px] [&>p]:leading-7 [&>p]:text-slate-600">
                <span className={purchaseIconTileClassName}>
                  <Crown className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                </span>
                <h3 className="text-balance font-bold leading-tight tracking-tight">
                  {t("benefitBadgeTitle")}
                </h3>
                <p>{t(isPartnerView ? "partnerBenefitBadgeDescription" : "benefitBadgeDescription")}</p>
              </div>
              <div className="relative pl-[52px] md:pl-0 [&>span]:absolute [&>span]:left-0 [&>span]:top-0 [&>span]:mb-3.5 [&>span]:size-9 [&>span]:rounded-lg [&>span]:border [&>span]:border-border [&>span]:bg-background md:[&>span]:static [&_svg]:size-[18px] [&>h3]:mb-[9px] [&>h3]:text-[15px] [&>h3]:tracking-[-0.02em] [&>p]:text-[13px] [&>p]:leading-7 [&>p]:text-slate-600">
                <span className={purchaseIconTileClassName}>
                  <RefreshCw className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                </span>
                <h3 className="text-balance font-bold leading-tight tracking-tight">
                  {t("benefitRenewalTitle")}
                </h3>
                <p>{t("benefitRenewalDescription")}</p>
              </div>
              <div className="relative pl-[52px] md:pl-0 [&>span]:absolute [&>span]:left-0 [&>span]:top-0 [&>span]:mb-3.5 [&>span]:size-9 [&>span]:rounded-lg [&>span]:border [&>span]:border-border [&>span]:bg-background md:[&>span]:static [&_svg]:size-[18px] [&>h3]:mb-[9px] [&>h3]:text-[15px] [&>h3]:tracking-[-0.02em] [&>p]:text-[13px] [&>p]:leading-7 [&>p]:text-slate-600">
                <span className={purchaseIconTileClassName}>
                  <ReceiptText className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                </span>
                <h3 className="text-balance font-bold leading-tight tracking-tight">
                  {t("benefitManageTitle")}
                </h3>
                <p>{t("benefitManageDescription")}</p>
              </div>
            </section>

            <OrderHistoryTable
              orders={myOrders}
              busy={busy}
              orderPlanName={orderPlanName}
              formatPrice={formatPrice}
              formatDate={formatDate}
              onResumeOrder={handleResumeOrder}
              onCancelOrder={(orderCode) => void handleCancelOrder(orderCode)}
            />

            <section
              className="grid grid-cols-1 gap-6 py-10 md:grid-cols-[1fr_1.65fr] md:gap-14 md:py-16 [&>div>p]:mt-3 [&>div>p]:text-sm [&>div>p]:text-muted-foreground"
              aria-labelledby="faq-title"
            >
              <div>
                <span className="mb-2 block text-[10px] font-bold leading-normal tracking-[0.13em] text-primary">
                  {t("faqEyebrow")}
                </span>
                <h2
                  className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
                  id="faq-title"
                >
                  {t("faqTitle")}
                </h2>
                <p>{t("faqDescription")}</p>
              </div>
              <div className="[&>details]:border-b [&>details]:border-border [&>details:first-child]:border-t [&_summary]:flex [&_summary]:min-h-16 [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:items-center [&_summary]:justify-between [&_summary]:gap-5 [&_summary]:py-[18px] [&_summary]:text-[13px] [&_summary]:font-semibold md:[&_summary]:text-sm [&_summary::-webkit-details-marker]:hidden [&_summary>svg]:size-4 [&_summary>svg]:text-muted-foreground [&_summary>svg]:transition-transform [&_summary>svg]:duration-200 [&_details[open]_summary>svg]:rotate-180 [&_details>p]:mb-[22px] [&_details>p]:mr-6 [&_details>p]:text-sm [&_details>p]:leading-[1.8] [&_details>p]:text-muted-foreground">
                {[1, 2, 3].map((index) => (
                  <details key={index}>
                    <summary>
                      {t(index === 1 && isPartnerView ? "partnerFaq1Question" : `faq${index}Question`)}
                      <ChevronDown className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                    </summary>
                    <p>{t(index === 1 && isPartnerView ? "partnerFaq1Answer" : `faq${index}Answer`)}</p>
                  </details>
                ))}
              </div>
            </section>
          </>
        )}

        {step === "CHECKOUT" && order && (
          <PurchaseCheckout
            order={order}
            selectedPlan={selectedPlan}
            remainingSeconds={remainingSeconds}
            countdown={countdown}
            isOrderExpired={isOrderExpired}
            busy={busy}
            processing={processing}
            paymentUnavailable={paymentUnavailable}
            cancellingOrderCode={cancellingOrderCode}
            orderPlanName={orderPlanName}
            formatPrice={formatPrice}
            onBackToPlans={handleBackToPlans}
            onStripeCheckout={() => void handleStripeCheckout()}
            onCancelOrder={(orderCode) => void handleCancelOrder(orderCode)}
          />
        )}

        {step === "SUCCESS" && order && (
          <PurchaseSuccess
            order={order}
            isPartner={selectedPlan?.targetRole === "RECRUITER" || isPartnerView}
            orderPlanName={orderPlanName}
            formatPrice={formatPrice}
            onManageMembership={() => setStep("PLANS")}
          />
        )}

        <footer className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-border py-6 text-xs text-muted-foreground md:gap-5 md:pb-[30px] md:pt-[25px]">
          <Link
            to="/"
            className="text-[21px] font-extrabold leading-none tracking-[-0.05em] text-primary"
          >
            InternHiring
          </Link>
          <span>{t("brandTagline")}</span>
          <span className="flex w-full items-center gap-1.5 md:ml-auto md:w-auto [&>svg]:size-3.5 [&>svg]:text-yellow-700">
            <Crown className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
            {t("footerNote")}
          </span>
        </footer>
      </div>
    </main>
  );
};

export default Purchase;
