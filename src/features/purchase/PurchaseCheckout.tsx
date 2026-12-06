import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Clock3,
  Crown,
  Loader2,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
  TimerOff,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OrderResponse, SubscriptionPlan } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PaymentCardBrands } from "./PaymentCardBrands";
import {
  purchaseButtonClassName,
  purchaseIconTileClassName,
} from "./purchaseUtils";

type PurchaseCheckoutProps = {
  order: OrderResponse;
  selectedPlan?: SubscriptionPlan;
  remainingSeconds: number;
  countdown: string;
  isOrderExpired: boolean;
  busy: boolean;
  processing: boolean;
  paymentUnavailable: boolean;
  cancellingOrderCode: string | null;
  orderPlanName: (item: OrderResponse) => string;
  formatPrice: (amount: number) => string;
  onBackToPlans: () => void;
  onStripeCheckout: () => void;
  onCancelOrder: (orderCode: string) => void;
};

export const PurchaseCheckout = ({
  order,
  selectedPlan,
  remainingSeconds,
  countdown,
  isOrderExpired,
  busy,
  processing,
  paymentUnavailable,
  cancellingOrderCode,
  orderPlanName,
  formatPrice,
  onBackToPlans,
  onStripeCheckout,
  onCancelOrder,
}: PurchaseCheckoutProps) => {
  const { t } = useTranslation(undefined, { keyPrefix: "purchase" });

  return (
    <section className="mb-16" aria-labelledby="payment-title">
      <div className="mb-[22px] flex flex-col items-start justify-between gap-3 md:flex-row md:items-center md:gap-4">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 text-[13px] font-semibold text-primary [&>svg]:size-4"
          onClick={onBackToPlans}
          disabled={busy}
        >
          <ArrowLeft className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
          {t("backToPlans")}
        </button>
        <div
          role="timer"
          aria-label={t("orderHoldRemaining")}
          aria-live="off"
          className={cn(
            "inline-flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs",
            remainingSeconds <= 60
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-primary/20 bg-primary/5 text-primary-dark",
          )}
        >
          <Clock3 className="size-4 shrink-0 stroke-[1.8]" aria-hidden="true" />
          <span>{t("orderHoldRemaining")}</span>
          <span className="min-w-[5ch] font-mono text-lg font-bold leading-none tabular-nums">
            {countdown}
          </span>
        </div>
      </div>

      {isOrderExpired && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-orange-200 bg-orange-50 p-4 text-orange-800"
        >
          <TimerOff className="size-5 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{t("orderExpiredTitle")}</p>
            <p className="mt-1 text-xs leading-relaxed">
              {t("orderExpiredDescription")}
            </p>
          </div>
          <Button
            variant="outline"
            className="h-11 w-auto border-orange-200 text-orange-800 hover:bg-orange-100"
            onClick={onBackToPlans}
            disabled={busy}
          >
            {t("backToPlans")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-[18px] md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-6">
        <div className="min-w-0 rounded-xl border border-border p-[22px] shadow-sm lg:p-7 [&>h2]:text-[23px]">
          <span className="mb-2 block text-[10px] font-bold leading-normal tracking-[0.13em] text-primary">
            {t("paymentEyebrow")}
          </span>
          <h2
            className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
            id="payment-title"
          >
            {t("paymentTitle")}
          </h2>

          <div id="payment-content" className="mt-4">
            <div className="grid gap-5">
              <div className="px-2 pb-2 pt-3.5 text-center [&>span]:mb-[18px] [&>span]:size-14 [&>h3]:text-xl [&>p]:mx-auto [&>p]:mb-5 [&>p]:mt-3 [&>p]:max-w-[390px] [&>p]:text-sm [&>p]:text-muted-foreground">
                <span className={purchaseIconTileClassName}>
                  <LockKeyhole className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                </span>
                <h3 className="text-balance font-bold leading-tight tracking-tight">
                  {t("stripeTitle")}
                </h3>
                <p>{t("stripeDescription")}</p>
                <PaymentCardBrands label={t("acceptedCards")} />
              </div>
              <Button
                className={purchaseButtonClassName}
                onClick={onStripeCheckout}
                disabled={paymentUnavailable}
              >
                {processing ? (
                  <Loader2 className="size-5 shrink-0 stroke-[1.8] animate-spin" aria-hidden="true" />
                ) : (
                  <LockKeyhole className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
                )}
                {t(processing ? "connectingStripe" : "continueStripe")}
                <ArrowRight className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>

        <aside
          className="row-start-1 min-w-0 rounded-xl border border-border bg-primary/[0.03] p-[22px] shadow-sm md:sticky md:top-[88px] md:row-start-auto lg:p-7"
          aria-labelledby="order-summary-title"
        >
          <div className="flex items-center gap-[9px] border-b border-border pb-[22px] [&>svg]:text-primary [&>h2]:text-lg [&>h2]:tracking-[-0.02em]">
            <ReceiptText className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
            <h2
              className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
              id="order-summary-title"
            >
              {t("orderSummary")}
            </h2>
          </div>
          <div className="flex items-center gap-3 py-6 [&_strong]:block [&_strong]:text-base [&_div>span]:mt-1 [&_div>span]:block [&_div>span]:text-xs [&_div>span]:text-slate-600">
            <span className={purchaseIconTileClassName}>
              <Crown className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
            </span>
            <div>
              <strong>{orderPlanName(order)}</strong>
              <span>
                {selectedPlan
                  ? t("durationBenefit", { count: selectedPlan.durationDays })
                  : "InternHiring Member"}
              </span>
            </div>
          </div>
          <dl className="grid gap-4 text-[13px] [&>div]:flex [&>div]:justify-between [&>div]:gap-5 [&>div:not(:last-child)]:items-baseline [&>div:not(:last-child)>dt]:text-slate-600 [&>div:not(:last-child)>dd]:font-semibold [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:[overflow-wrap:anywhere]">
            <div>
              <dt>{t("orderCode")}</dt>
              <dd className="font-mono tabular-nums [overflow-wrap:anywhere]">
                {order.orderCode}
              </dd>
            </div>
            <div>
              <dt>{t("subtotal")}</dt>
              <dd>{formatPrice(order.amount)}</dd>
            </div>
            <div>
              <dt>{t("serviceFee")}</dt>
              <dd>{formatPrice(0)}</dd>
            </div>
            <div className="mt-1 items-center border-t border-border pt-5 [&>dt]:font-semibold [&>dt]:text-foreground [&>dd]:text-[26px] [&>dd]:font-extrabold [&>dd]:tracking-[-0.04em] [&>dd]:text-primary">
              <dt>{t("total")}</dt>
              <dd>{formatPrice(order.amount)}</dd>
            </div>
          </dl>
          <div className="mt-4 flex gap-2.5 border-t border-border py-4 text-xs md:mt-6 [&>svg]:size-[17px] [&>svg]:text-primary [&_p]:mt-1.5 [&_p]:leading-[1.7] [&_p]:text-slate-600">
            <ShieldCheck className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
            <div>
              <strong>{t("activationTitle")}</strong>
              <p>{t("activationDescription")}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-4 h-11 w-full gap-2 border-red-200 bg-red-50 font-semibold text-red-700 shadow-none hover:border-red-300 hover:bg-red-100 hover:text-red-800"
            onClick={() => onCancelOrder(order.orderCode)}
            disabled={busy || isOrderExpired}
          >
            {cancellingOrderCode === order.orderCode ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Ban className="size-4" aria-hidden="true" />
            )}
            {t(
              cancellingOrderCode === order.orderCode
                ? "cancellingOrder"
                : "cancelOrder",
            )}
          </Button>
        </aside>
      </div>
    </section>
  );
};
