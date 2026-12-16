import { Check, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { normalizeLanguage } from "@/lib/i18n";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type LanguageSwitcherProps = {
  variant?: "select" | "navbar";
};

export function LanguageSwitcher({ variant = "select" }: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation();
  const currentLanguage = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  const changeLanguage = (lng: string) => {
    void i18n.changeLanguage(normalizeLanguage(lng));
  };

  if (variant === "navbar") {
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={t("language.placeholder")}
            className="flex h-16 min-w-[76px] flex-col items-center justify-center gap-1 border-b-2 border-transparent px-2.5 text-[11px] font-medium whitespace-nowrap text-slate-600 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary data-[state=open]:text-primary"
          >
            <Globe className="h-5 w-5" aria-hidden="true" />
            <span>{t("language.placeholder")}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" sideOffset={6} collisionPadding={12} className="w-32 min-w-0 rounded-xl p-1 shadow-lg">
          {(["vi", "en"] as const).map((lng) => {
            const active = currentLanguage === lng;
            return (
              <DropdownMenuItem
                key={lng}
                onSelect={() => changeLanguage(lng)}
                className="flex cursor-pointer items-center justify-between gap-1.5 rounded-md px-2 py-1.5 text-sm hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground"
              >
                <span>{t(`language.${lng}`)}</span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <Select value={currentLanguage} onValueChange={changeLanguage}>
      <SelectTrigger
        aria-label={t("language.placeholder")}
        className="h-9 w-[120px] border-none bg-transparent text-sm transition hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-current"
      >
        <SelectValue placeholder={t("language.placeholder")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem
          value="vi"
          className="cursor-pointer hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground data-[highlighted]:bg-primary data-[highlighted]:text-primary-foreground"
        >
          {t("language.vi")}
        </SelectItem>
        <SelectItem
          value="en"
          className="cursor-pointer hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground data-[highlighted]:bg-primary data-[highlighted]:text-primary-foreground"
        >
          {t("language.en")}
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
