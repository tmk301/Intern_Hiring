import { ArrowRight, Check, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { OrderResponse } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MemberBadge } from "@/components/MemberBadge";
import { cn } from "@/lib/utils";
import {
  purchaseButtonClassName,
  purchaseOutlineButtonClassName,
  purchaseStatusBadgeClassName,
} from "./purchaseUtils";

type PurchaseSuccessProps = {
  order: OrderResponse;
  isPartner?: boolean;
  orderPlanName: (item: OrderResponse) => string;
  formatPrice: (amount: number) => string;
  onManageMembership: () => void;
};

export const PurchaseSuccess = ({
  order,
  isPartner = false,
  orderPlanName,
  formatPrice,
  onManageMembership,
}: PurchaseSuccessProps) => {
  const { t } = useTranslation(undefined, { keyPrefix: "purchase" });

  return (
    <section
      className="mx-auto mb-10 max-w-[600px] rounded-xl border border-border border-t-[3px] border-t-primary px-5 py-7 text-center shadow-soft md:mb-16 md:p-9 [&>h2]:mt-4 [&>h2]:text-[26px] [&>p]:mt-3 [&>p]:text-sm [&>p]:text-muted-foreground"
      aria-labelledby="success-receipt-title"
    >
      <span className="mx-auto mb-[18px] flex size-[72px] items-center justify-center rounded-full bg-emerald-50 text-emerald-700 [&>svg]:size-9">
        <CheckCircle2 className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
      </span>
      <MemberBadge size="sm" role={isPartner ? "RECRUITER" : "CANDIDATE"} />
      <h2
        className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
        id="success-receipt-title"
      >
        {t(isPartner ? "partnerWelcome" : "welcomeMember")}
      </h2>
      <p>{t(isPartner ? "partnerSuccessMessage" : "successMessage")}</p>
      <dl className="mt-7 grid gap-4 rounded-lg border border-border bg-primary/[0.03] p-4 text-left text-xs md:p-5 [&>div]:flex [&>div]:items-baseline [&>div]:justify-between [&>div]:gap-5 [&_dt]:text-slate-600 [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:font-semibold [&_dd]:[overflow-wrap:anywhere]">
        <div>
          <dt>{t("orderCode")}</dt>
          <dd className="font-mono tabular-nums [overflow-wrap:anywhere]">
            {order.orderCode}
          </dd>
        </div>
        {order.transactionId && (
          <div>
            <dt>{t("transactionId")}</dt>
            <dd className="font-mono tabular-nums [overflow-wrap:anywhere]">
              {order.transactionId}
            </dd>
          </div>
        )}
        <div>
          <dt>{t("plan")}</dt>
          <dd>{orderPlanName(order)}</dd>
        </div>
        <div>
          <dt>{t("amountPaid")}</dt>
          <dd>{formatPrice(order.amount)}</dd>
        </div>
        <div>
          <dt>{t("status")}</dt>
          <dd>
            <span className={cn(purchaseStatusBadgeClassName, "bg-emerald-50 text-emerald-700")}>
              <Check className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
              {t("activated")}
            </span>
          </dd>
        </div>
      </dl>
      <div className="mt-6 grid gap-3">
        {isPartner ? (
          <>
            <Button className={purchaseButtonClassName} asChild>
              <Link to="/recruiter-verification">
                {t("setupCompanyProfileNow")}
                <ArrowRight className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              className={cn(purchaseButtonClassName, purchaseOutlineButtonClassName)}
              asChild
            >
              <Link to="/recruiter">
                {t("setupCompanyLaterDashboard")}
              </Link>
            </Button>
          </>
        ) : (
          <>
            <Button className={purchaseButtonClassName} asChild>
              <Link to="/profile">
                {t("viewProfile")}
                <ArrowRight className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              className={cn(purchaseButtonClassName, purchaseOutlineButtonClassName)}
              onClick={onManageMembership}
            >
              {t("manageMembership")}
            </Button>
          </>
        )}
      </div>
    </section>
  );
};
