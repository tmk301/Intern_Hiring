import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

const GLOSSARY_KEYS = [
  "viva",
  "blindCv",
  "workProof",
  "zeroLeak",
  "sla",
  "microTask",
] as const;

type BlindGlossarySectionProps = {
  compact?: boolean;
};

export function BlindGlossarySection({ compact = false }: BlindGlossarySectionProps) {
  const { t } = useTranslation();

  return (
    <section
      className={
        compact
          ? "grid grid-cols-1 gap-5 rounded-xl border border-slate-200 bg-white p-5 [&>div>p]:mt-2 [&>div>p]:text-xs [&>div>p]:text-slate-600"
          : "grid grid-cols-1 gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:grid-cols-[1fr_1.65fr] md:gap-12 md:p-8 [&>div>p]:mt-3 [&>div>p]:text-sm [&>div>p]:text-slate-600"
      }
      aria-labelledby="blind-glossary-title"
    >
      <div>
        <span className="mb-2 block text-[10px] font-bold uppercase leading-normal tracking-[0.13em] text-primary">
          {t("blindGlossary.eyebrow")}
        </span>
        <h2
          id="blind-glossary-title"
          className={
            compact
              ? "text-balance text-lg font-bold leading-tight tracking-[-0.02em] text-foreground"
              : "text-balance text-[clamp(22px,2.4vw,28px)] font-bold leading-tight tracking-[-0.03em] text-foreground"
          }
        >
          {t("blindGlossary.title")}
        </h2>
        <p>{t("blindGlossary.description")}</p>
      </div>

      <div className="[&>details]:border-b [&>details]:border-slate-200 [&>details:first-child]:border-t [&_summary]:flex [&_summary]:min-h-14 [&_summary]:cursor-pointer [&_summary]:list-none [&_summary]:items-center [&_summary]:justify-between [&_summary]:gap-4 [&_summary]:py-4 [&_summary]:text-[13px] [&_summary]:font-semibold [&_summary]:text-foreground md:[&_summary]:text-sm [&_summary::-webkit-details-marker]:hidden [&_summary>svg]:size-4 [&_summary>svg]:text-slate-500 [&_summary>svg]:transition-transform [&_summary>svg]:duration-200 [&_details[open]_summary>svg]:rotate-180 [&_details>p]:mb-5 [&_details>p]:mr-4 [&_details>p]:text-sm [&_details>p]:leading-[1.75] [&_details>p]:text-slate-600">
        {GLOSSARY_KEYS.map((key, index) => (
          <details key={key} open={index === 0 && !compact}>
            <summary>
              {t(`blindGlossary.items.${key}.question`)}
              <ChevronDown className="size-4 shrink-0 stroke-[1.8]" aria-hidden="true" />
            </summary>
            <p>{t(`blindGlossary.items.${key}.answer`)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
