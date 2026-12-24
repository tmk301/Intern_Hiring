import type { ButtonHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type ActionIconVariant =
  | "view"
  | "show"
  | "hide"
  | "approve"
  | "reject"
  | "delete"
  | "restore"
  | "warning";

const actionIconClassNames: Record<ActionIconVariant, string> = {
  view: "border-sky-200 text-sky-700 hover:border-primary hover:bg-primary hover:text-primary-foreground",
  show: "border-slate-200 text-slate-700 hover:border-primary hover:bg-primary hover:text-primary-foreground",
  hide: "border-slate-200 text-slate-700 hover:border-primary hover:bg-primary hover:text-primary-foreground",
  approve: "border-emerald-200 text-emerald-700 hover:border-emerald-600 hover:bg-emerald-600 hover:text-white",
  reject: "border-red-200 text-red-700 hover:border-destructive hover:bg-destructive hover:text-destructive-foreground",
  delete: "border-red-200 text-red-700 hover:border-destructive hover:bg-destructive hover:text-destructive-foreground",
  restore: "border-blue-200 text-blue-700 hover:border-primary hover:bg-primary hover:text-primary-foreground",
  warning: "border-amber-200 text-amber-700 hover:border-amber-500 hover:bg-amber-500 hover:text-accent-foreground",
};

type ActionIconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  icon: LucideIcon;
  label: string;
  disabledTooltip?: string;
  variantStyle: ActionIconVariant;
};

export function ActionIconButton({
  icon: Icon,
  label,
  disabledTooltip,
  variantStyle,
  className,
  type = "button",
  ...buttonProps
}: ActionIconButtonProps) {
  const button = (
    <Button
      type={type}
      variant="outline"
      size="icon"
      className={cn(
        "h-9 w-9 rounded-lg bg-white shadow-none",
        actionIconClassNames[variantStyle],
        className,
      )}
      aria-label={label}
      {...buttonProps}
    >
      <Icon className="h-4 w-4" />
    </Button>
  );
  const explainDisabled = buttonProps.disabled && disabledTooltip;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {explainDisabled ? <span className="inline-flex" tabIndex={0} aria-label={`${label}: ${disabledTooltip}`}>{button}</span> : button}
      </TooltipTrigger>
      <TooltipContent>{explainDisabled || label}</TooltipContent>
    </Tooltip>
  );
}
