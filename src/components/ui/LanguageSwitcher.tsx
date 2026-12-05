import { useTranslation } from "react-i18next";
import { normalizeLanguage } from "@/lib/i18n";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const currentLanguage = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

  const changeLanguage = (lng: string) => {
    void i18n.changeLanguage(normalizeLanguage(lng));
  };

  return (
    <Select value={currentLanguage} onValueChange={changeLanguage}>
      <SelectTrigger
        aria-label={t("language.placeholder")}
        className="h-9 w-[120px] border-none bg-transparent text-sm transition hover:bg-primary/10 hover:text-primary"
      >
        <SelectValue placeholder={t("language.placeholder")} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="vi">{t("language.vi")}</SelectItem>
        <SelectItem value="en">{t("language.en")}</SelectItem>
      </SelectContent>
    </Select>
  );
}
