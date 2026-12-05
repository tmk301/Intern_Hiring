import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  Crown,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SubscriptionPlan, UserSubscriptionResponse } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MemberBadge } from "@/components/MemberBadge";
import { cn } from "@/lib/utils";
import {
  PLAN_BENEFIT_KEYS,
  purchaseButtonClassName,
  purchaseOutlineButtonClassName,
} from "./purchaseUtils";

type PlanCardsSectionProps = {
  plans: SubscriptionPlan[];
  monthlyPlan?: SubscriptionPlan;
  selectedPlanId: number | null;
  loading: boolean;
  busy: boolean;
  usingFallback: boolean;
  hasMember: boolean;
  activeSubscription: UserSubscriptionResponse | null;
  formatPrice: (amount: number) => string;
  planName: (plan: SubscriptionPlan) => string;
  onRetry: () => void;
  onStartCheckout: (planId: number) => void;
};

export const PlanCardsSection = ({
  plans,
  monthlyPlan,
  selectedPlanId,
  loading,
  busy,
  usingFallback,
  hasMember,
  activeSubscription,
  formatPrice,
  planName,
  onRetry,
  onStartCheckout,
}: PlanCardsSectionProps) => {
  const { t } = useTranslation(undefined, { keyPrefix: "purchase" });

  return (
    <section
      id="member-plans"
      className="scroll-mt-[90px]"
      aria-labelledby="plans-title"
      aria-busy={loading}
    >
      <div className="mb-5 flex flex-col items-start justify-between gap-2.5 md:mb-[26px] md:flex-row md:items-end md:gap-5 [&>p]:text-[13px] [&>p]:text-muted-foreground md:[&>p]:max-w-[310px] md:[&>p]:text-right md:[&>p]:text-sm">
        <div>
          <span className="mb-2 block text-[10px] font-bold leading-normal tracking-[0.13em] text-primary">
            {t("plansEyebrow")}
          </span>
          <h2
            className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
            id="plans-title"
          >
            {t("plansTitle")}
          </h2>
        </div>
        <p>{t("plansDescription")}</p>
      </div>
      {usingFallback && (
        <div
          className="mb-5 flex flex-wrap items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs leading-[1.65] text-amber-900 md:flex-nowrap [&>svg]:mt-0.5 [&>svg]:size-4 [&>p]:flex-1 [&>button]:inline-flex [&>button]:min-h-11 [&>button]:items-center [&>button]:gap-[5px] [&>button]:whitespace-nowrap [&>button]:font-semibold [&>button]:underline md:[&>button]:min-h-7 [&>button>svg]:size-[13px]"
          role="status"
        >
          <Info className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
          <p>{t("fallbackNotice")}</p>
          <button type="button" onClick={onRetry} disabled={busy}>
            <RefreshCw className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
        {loading && plans.length === 0
          ? [0, 1].map((index) => (
              <div
                key={index}
                className="flex min-h-[460px] items-center justify-center gap-3 rounded-xl border border-border bg-secondary text-muted-foreground"
              >
                <Loader2 className="size-5 shrink-0 stroke-[1.8] animate-spin" aria-hidden="true" />
                <span>{t("loadingPlans")}</span>
              </div>
            ))
          : plans.map((plan) => {
              const yearly = plan.billingCycle === "YEARLY";
              const savings =
                yearly && monthlyPlan ? monthlyPlan.price * 12 - plan.price : 0;
              const savingsPercent =
                savings > 0 && monthlyPlan
                  ? Math.round((savings / (monthlyPlan.price * 12)) * 100)
                  : 0;
              const current =
                hasMember &&
                activeSubscription?.active &&
                activeSubscription.planCode === plan.code;

              return (
                <article
                  data-yearly={yearly}
                  className={cn(
                    "group/plan flex flex-col rounded-xl border border-border bg-card px-6 pb-[18px] pt-[26px] shadow-sm transition-[box-shadow,transform] duration-200 hover:-translate-y-[3px] hover:shadow-md motion-reduce:hover:translate-y-0 md:px-8 md:pt-[30px] max-[374px]:px-5 [&_h3]:text-[25px] [&_h3]:tracking-[-0.03em]",
                    yearly &&
                      "relative border-primary-dark bg-primary-dark text-primary-foreground before:absolute before:-top-px before:inset-x-7 before:h-[3px] before:rounded-b-[3px] before:bg-accent before:content-['']",
                  )}
                  key={plan.id}
                >
                  <div className="mb-[21px] flex items-center justify-between gap-4">
                    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-primary/5 text-primary [&>svg]:size-[23px] group-data-[yearly=true]/plan:bg-white/10 group-data-[yearly=true]/plan:text-accent-light">
                      {yearly ? (
                        <Crown className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                      ) : (
                        <CalendarDays className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground [&>svg]:size-[13px] group-data-[yearly=true]/plan:rounded-[5px] group-data-[yearly=true]/plan:bg-accent-light group-data-[yearly=true]/plan:px-[9px] group-data-[yearly=true]/plan:py-[5px] group-data-[yearly=true]/plan:text-foreground">
                      {yearly ? (
                        <>
                          <Sparkles className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                          {t("recommended")}
                        </>
                      ) : (
                        t("flexibleChoice")
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-balance font-bold leading-tight tracking-tight">
                      {planName(plan)}
                    </h3>
                    {current && (
                      <span className="inline-flex items-center gap-1 rounded px-[7px] py-[3px] text-[11px] bg-emerald-50 text-emerald-700 [&>svg]:size-3">
                        <Check className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                        {t("current")}
                      </span>
                    )}
                  </div>
                  <p className="mt-[9px] text-sm text-muted-foreground group-data-[yearly=true]/plan:text-blue-100">
                    {t(yearly ? "yearlyDescription" : "monthlyDescription")}
                  </p>
                  <div className="mt-[25px] flex flex-wrap items-baseline gap-2 tabular-nums [&>strong]:text-[clamp(32px,3.8vw,44px)] [&>strong]:font-extrabold [&>strong]:leading-[1.2] [&>strong]:tracking-[-0.055em] max-md:[&>strong]:text-[40px] max-[374px]:[&>strong]:text-[35px] [&>span]:text-sm [&>span]:text-muted-foreground group-data-[yearly=true]/plan:[&>span]:text-blue-100">
                    <strong>{formatPrice(plan.price)}</strong>
                    <span>/ {t(yearly ? "year" : "month")}</span>
                  </div>
                  <div className="mt-2.5 flex min-h-[30px] flex-wrap items-center gap-2 text-xs text-muted-foreground group-data-[yearly=true]/plan:text-blue-100">
                    {yearly && savings > 0 ? (
                      <>
                        <span className="rounded border border-white/15 bg-white/10 px-[7px] py-[3px] text-[11px] font-semibold text-accent-light">
                          {t("savePercent", { percent: savingsPercent })}
                        </span>
                        <span>
                          {t("monthlyEquivalent", {
                            price: formatPrice(Math.round(plan.price / 12)),
                          })}
                        </span>
                      </>
                    ) : (
                      <span>{t("onePayment", { count: plan.durationDays })}</span>
                    )}
                  </div>
                  <div className="mb-5 mt-6 h-px bg-border group-data-[yearly=true]/plan:bg-white/20" />
                  <p className="mb-[15px] text-[13px] font-semibold">{t("included")}</p>
                  <ul className="mb-7 grid list-none gap-[13px] p-0 text-sm [&>li]:flex [&>li]:items-start [&>li]:gap-2.5 [&>li>svg]:mt-0.5 [&>li>svg]:size-[17px] [&>li>svg]:text-primary group-data-[yearly=true]/plan:[&>li>svg]:text-accent-light">
                    <li>
                      <CheckCircle2 className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                      <span>
                        {t("badgeBenefit")}{" "}
                        <MemberBadge
                          size="sm"
                          className="group-data-[yearly=true]/plan:border-white/25 group-data-[yearly=true]/plan:bg-white/10 group-data-[yearly=true]/plan:text-white group-data-[yearly=true]/plan:[&_svg]:text-accent-light"
                        />
                      </span>
                    </li>
                    {PLAN_BENEFIT_KEYS.map((key) => (
                      <li key={key}>
                        <CheckCircle2 className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                        <span>{t(key, { count: plan.durationDays })}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    className={cn(
                      purchaseButtonClassName,
                      "mt-auto",
                      yearly
                        ? "bg-accent text-accent-foreground hover:bg-accent-light"
                        : purchaseOutlineButtonClassName,
                    )}
                    onClick={() => onStartCheckout(plan.id)}
                    disabled={busy || usingFallback}
                  >
                    {loading && selectedPlanId === plan.id && (
                      <Loader2 className="size-5 shrink-0 stroke-[1.8] animate-spin" aria-hidden="true" />
                    )}
                    {t(
                      hasMember
                        ? "renewPlan"
                        : yearly
                          ? "chooseYearly"
                          : "chooseMonthly",
                    )}
                    <ArrowRight className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                  </Button>
                  <p className="mt-3 min-h-5 text-center text-[11px] text-muted-foreground group-data-[yearly=true]/plan:text-blue-100">
                    {yearly && savings > 0
                      ? t("yearlySaving", { price: formatPrice(savings) })
                      : t("monthlyFootnote")}
                  </p>
                </article>
              );
            })}
      </div>
      <div className="mt-[25px] flex flex-col items-start justify-center gap-2.5 px-1 text-xs text-muted-foreground md:flex-row md:flex-wrap md:items-center md:gap-x-8 md:gap-y-4 md:px-0 [&>span]:flex [&>span]:items-center [&>span]:gap-[7px] [&_svg]:size-[15px] [&_svg]:text-primary">
        <span>
          <ShieldCheck className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
          {t("transparentPricing")}
        </span>
        <span>
          <BadgeCheck className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
          {t("activateAfterPayment")}
        </span>
        <span>
          <RefreshCw className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
          {t("flexibleRenewal")}
        </span>
      </div>
    </section>
  );
};
