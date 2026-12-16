import { PAYMENT_CARD_BRANDS } from "./purchaseUtils";

export const PaymentCardBrands = ({ label }: { label: string }) => (
  <ul
    className="m-0 flex list-none flex-wrap items-center justify-center gap-2 p-0"
    aria-label={label}
  >
    {PAYMENT_CARD_BRANDS.map(({ name, logo }) => (
      <li
        className="flex min-h-11 items-center justify-center gap-[7px] whitespace-nowrap rounded-[7px] border border-border bg-background px-2.5 py-[7px] text-[11px] font-semibold text-slate-600 [&>img]:block [&>img]:h-[26px] [&>img]:w-10 [&>img]:shrink-0 [&>img]:object-contain"
        key={logo}
      >
        <img src={`/payment-cards/${logo}.svg`} alt="" width={40} height={26} />
        <span>{name}</span>
      </li>
    ))}
  </ul>
);
