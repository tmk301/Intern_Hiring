import { BadgeCheck, Building2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isSafeImageUrl } from "@/lib/urlSafety";
import { cn } from "@/lib/utils";

export function CompanyLogo({
  url,
  isPartner,
  size = "sm",
}: {
  url?: string | null;
  isPartner?: boolean | null;
  size?: "sm" | "lg";
}) {
  const { t } = useTranslation();
  const partnerLabel = t("nav.partnerBadgeLabel");
  const hasLogo = isSafeImageUrl(url);

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-xl",
        size === "lg" ? "h-20 w-20 sm:h-24 sm:w-24" : "h-16 w-16",
        isPartner
          ? "bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 p-1 shadow-md ring-2 ring-white"
          : "bg-white p-0.5 shadow-sm",
      )}
      title={isPartner ? partnerLabel : undefined}
    >
      <span className={cn("flex h-full w-full items-center justify-center overflow-hidden rounded-lg p-1", hasLogo ? "bg-primary-foreground" : "bg-card")}>
        {hasLogo ? (
          <img className="h-full w-full object-contain" src={url} alt="" />
        ) : (
          <Building2 className={cn("text-primary", size === "lg" ? "h-10 w-10" : "h-6 w-6")} aria-hidden="true" />
        )}
      </span>
      {isPartner && (
        <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-amber-500 text-white shadow-sm" role="img" aria-label={partnerLabel}>
          <BadgeCheck className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
    </span>
  );
}
