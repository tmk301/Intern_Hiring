import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BriefcaseBusiness, Coffee, Hand, Heart, Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  EMOJI_CATEGORIES,
  loadRecentEmojis,
  rememberRecentEmoji,
  type EmojiCategoryId,
} from "./emojiData";

const CATEGORY_ICONS: Record<EmojiCategoryId, typeof Smile> = {
  smileys: Smile,
  gestures: Hand,
  work: BriefcaseBusiness,
  symbols: Heart,
  lifestyle: Coffee,
};

type EmojiPickerPopoverProps = {
  onSelect: (emoji: string) => void;
  disabled?: boolean;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  inDialog?: boolean;
  showLabel?: boolean;
  className?: string;
};

export function EmojiPickerPopover({
  onSelect,
  disabled = false,
  align = "start",
  side = "top",
  inDialog = false,
  showLabel = false,
  className,
}: EmojiPickerPopoverProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<EmojiCategoryId>("smileys");
  const [recent, setRecent] = useState<string[]>(() => loadRecentEmojis());

  const activeCategory =
    EMOJI_CATEGORIES.find((c) => c.id === category) || EMOJI_CATEGORIES[0];

  const handlePick = (emoji: string) => {
    setRecent(rememberRecentEmoji(emoji));
    onSelect(emoji);
  };

  const triggerButton = (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={disabled}
      aria-label={t("network.emoji.buttonLabel")}
      className={cn(
        "h-8 w-auto shrink-0 gap-1.5 whitespace-nowrap px-2 text-slate-600 hover:bg-primary/10 hover:text-primary hover:[&_svg]:text-current",
        open && "bg-primary/10 text-primary [&_svg]:text-current",
        className,
      )}
    >
      <Smile className="h-4 w-4 text-amber-500" aria-hidden="true" />
      {showLabel && <span className="text-xs font-medium">{t("network.emoji.shortLabel")}</span>}
    </Button>
  );

  return (
    <Popover open={open} onOpenChange={setOpen} modal={inDialog}>
      {!showLabel ? (
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
          </TooltipTrigger>
          <TooltipPortal>
            <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
              {t("network.emoji.buttonLabel")}
            </TooltipContent>
          </TooltipPortal>
        </Tooltip>
      ) : (
        <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
      )}
      <PopoverContent
        align={align}
        side={side}
        sideOffset={8}
        collisionPadding={12}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onWheel={(e) => e.stopPropagation()}
        className="z-[60] w-[312px] overflow-hidden rounded-xl border border-border bg-white p-0 shadow-lg"
      >
        <div className="flex items-center border-b border-border bg-secondary/40 px-1.5 py-1">
          {EMOJI_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const active = cat.id === category;
            const label = t(`network.emoji.categories.${cat.id}`);
            return (
              <Tooltip key={cat.id} delayDuration={150}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={label}
                    onClick={() => setCategory(cat.id)}
                    className={cn(
                      "flex flex-1 items-center justify-center rounded-lg py-1.5 transition-colors",
                      active
                        ? "bg-white text-primary shadow-sm"
                        : "text-muted-foreground hover:bg-white/60 hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipPortal>
                  <TooltipContent side="top" className="z-[70] px-2 py-1 text-xs font-medium">
                    {label}
                  </TooltipContent>
                </TooltipPortal>
              </Tooltip>
            );
          })}
        </div>

        <div className="max-h-56 overflow-y-auto p-2.5">
          {recent.length > 0 && (
            <div className="mb-2 border-b border-border/60 pb-2">
              <p className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {t("network.emoji.recent")}
              </p>
              <div className="grid grid-cols-8 gap-0.5">
                {recent.map((emoji) => (
                  <button
                    key={`recent-${emoji}`}
                    type="button"
                    onClick={() => handlePick(emoji)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none transition-transform hover:scale-110 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t(`network.emoji.categories.${activeCategory.id}`)}
          </p>
          <div className="grid grid-cols-8 gap-0.5">
            {activeCategory.emojis.map((emoji) => (
              <button
                key={`${activeCategory.id}-${emoji}`}
                type="button"
                onClick={() => handlePick(emoji)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none transition-transform hover:scale-110 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
