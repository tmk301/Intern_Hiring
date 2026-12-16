import React from "react";
import { BadgeCheck, Crown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { isRecruiterRole } from "@/lib/roles";
import { cn } from "@/lib/utils";

interface MemberBadgeProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  role?: string | null;
}

export const MemberBadge: React.FC<MemberBadgeProps> = ({
  className,
  size = "md",
  showText = true,
  role,
}) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const effectiveRole = role !== undefined ? role : user?.role;
  const isPartner = isRecruiterRole(effectiveRole);

  const sizeClasses = {
    sm: "h-5 gap-1 px-1.5 text-[10px]",
    md: "h-6 gap-1.5 px-2 text-[11px]",
    lg: "h-7 gap-1.5 px-2.5 text-xs",
  };

  const iconSizes = {
    sm: "h-3 w-3",
    md: "h-3.5 w-3.5",
    lg: "h-4 w-4",
  };

  const badgeTitle = isPartner ? t("nav.partnerBadgeLabel") : t("nav.memberBadgeLabel");
  const badgeText = isPartner ? t("nav.partnerBadgeShort") : t("nav.memberBadgeShort");
  const Icon = isPartner ? BadgeCheck : Crown;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 select-none items-center whitespace-nowrap rounded-md border border-primary/20 bg-primary/5 align-middle font-semibold leading-none text-primary-dark",
        "dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200",
        sizeClasses[size],
        className,
      )}
      title={badgeTitle}
      role={showText ? undefined : "img"}
      aria-label={showText ? undefined : badgeTitle}
    >
      <Icon
        className={cn(
          "shrink-0 text-amber-700 dark:text-amber-300",
          iconSizes[size],
        )}
        strokeWidth={1.8}
        aria-hidden="true"
      />
      {showText && <span>{badgeText}</span>}
    </span>
  );
};

export default MemberBadge;
