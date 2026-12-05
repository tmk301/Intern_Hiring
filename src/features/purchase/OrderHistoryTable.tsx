import { Ban, CreditCard, History } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OrderResponse } from "@/lib/api";
import { ActionIconButton } from "@/components/ui/action-icon-button";
import { cn } from "@/lib/utils";
import { ORDER_STATUS_META, purchaseStatusBadgeClassName } from "./purchaseUtils";

type OrderHistoryTableProps = {
  orders: OrderResponse[];
  busy: boolean;
  orderPlanName: (item: OrderResponse) => string;
  formatPrice: (amount: number) => string;
  formatDate: (value: string) => string;
  onResumeOrder: (item: OrderResponse) => void;
  onCancelOrder: (orderCode: string) => void;
};

const COLUMNS = [
  "orderCode",
  "plan",
  "amount",
  "paymentMethod",
  "createdAt",
  "status",
  "actions",
] as const;

export const OrderHistoryTable = ({
  orders,
  busy,
  orderPlanName,
  formatPrice,
  formatDate,
  onResumeOrder,
  onCancelOrder,
}: OrderHistoryTableProps) => {
  const { t } = useTranslation(undefined, { keyPrefix: "purchase" });

  if (orders.length === 0) return null;

  return (
    <section
      className="mt-12 [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2.5 [&_h2>svg]:size-[23px] [&_h2>svg]:text-primary"
      aria-labelledby="history-title"
    >
      <div className="mb-5 flex flex-col items-start justify-between gap-2.5 md:mb-[26px] md:flex-row md:items-end md:gap-5 [&>p]:text-[13px] [&>p]:text-muted-foreground md:[&>p]:max-w-[310px] md:[&>p]:text-right md:[&>p]:text-sm">
        <div>
          <span className="mb-2 block text-[10px] font-bold leading-normal tracking-[0.13em] text-primary">
            {t("yourAccount")}
          </span>
          <h2
            className="text-balance text-[clamp(24px,2.5vw,30px)] font-bold leading-tight tracking-[-0.035em]"
            id="history-title"
          >
            <History className="size-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
            {t("historyTitle")}
          </h2>
        </div>
        <span className="whitespace-nowrap rounded-[5px] bg-secondary px-2.5 py-1 text-xs text-slate-600">
          {t("orderCount", { count: orders.length })}
        </span>
      </div>
      <div
        className="overflow-x-auto rounded-xl border border-border"
        tabIndex={0}
        role="region"
        aria-label={t("historyTitle")}
      >
        <table className="w-full border-collapse text-left text-xs [&_th]:whitespace-nowrap [&_th]:bg-secondary [&_th]:px-4 [&_th]:py-3.5 [&_th]:text-[11px] [&_th]:font-semibold [&_th]:text-slate-600 [&_td]:border-t [&_td]:border-border [&_td]:p-4 [&_tr:hover_td]:bg-primary/[0.03]">
          <caption className="sr-only">{t("historyTitle")}</caption>
          <thead>
            <tr>
              {COLUMNS.map((key) => (
                <th
                  scope="col"
                  key={key}
                  className={key === "actions" ? "text-center" : undefined}
                >
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.map((item) => {
              const { className: statusClassName, icon: StatusIcon } =
                ORDER_STATUS_META[item.status];
              return (
                <tr key={item.id}>
                  <td>
                    <span className="font-mono tabular-nums [overflow-wrap:anywhere]">
                      {item.orderCode}
                    </span>
                  </td>
                  <td>{orderPlanName(item)}</td>
                  <td className="whitespace-nowrap font-semibold tabular-nums">
                    {formatPrice(item.amount)}
                  </td>
                  <td>
                    {t(
                      item.paymentMethod === "STRIPE"
                        ? "stripeMethod"
                        : item.paymentMethod === "CREDIT_CARD"
                          ? "cardMethod"
                          : "qrMethod",
                    )}
                  </td>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>
                    <span className={cn(purchaseStatusBadgeClassName, statusClassName)}>
                      <StatusIcon className="size-3 shrink-0 stroke-[1.8]" aria-hidden="true" />
                      {t(`status${item.status}`)}
                    </span>
                  </td>
                  <td className="text-center align-middle">
                    {item.status === "PENDING" ? (
                      <div className="flex items-center justify-center gap-2">
                        <ActionIconButton
                          icon={CreditCard}
                          label={t("pay")}
                          variantStyle="restore"
                          className="h-11 w-11"
                          onClick={() => onResumeOrder(item)}
                          disabled={busy}
                        />
                        <ActionIconButton
                          icon={Ban}
                          label={t("cancel")}
                          variantStyle="reject"
                          className="h-11 w-11"
                          onClick={() => onCancelOrder(item.orderCode)}
                          disabled={busy}
                        />
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
