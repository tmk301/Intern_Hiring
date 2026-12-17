import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type BackButtonProps = {
  onClick: () => void;
  label?: string;
  disabled?: boolean;
  onDark?: boolean;
  className?: string;
};

export function BackButton({ onClick, label, disabled, onDark = false, className }: BackButtonProps) {
  const { t } = useTranslation();
  const accessibleLabel = label || t("common.back");

  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={accessibleLabel}
          disabled={disabled}
          onClick={onClick}
          className={cn(
            "group h-10 w-10 text-muted-foreground hover:bg-transparent hover:text-primary",
            onDark && "text-white hover:bg-transparent hover:text-white",
            className,
          )}
        >
          <ArrowLeft className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1 motion-reduce:transform-none" aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
          {accessibleLabel}
        </TooltipContent>
      </TooltipPortal>
    </Tooltip>
  );
}
