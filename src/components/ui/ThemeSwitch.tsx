import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslation } from "react-i18next";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const { t } = useTranslation();
  const dark = resolvedTheme === "dark";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          role="switch"
          aria-label={t("nav.darkMode")}
          aria-checked={dark}
          onClick={() => setTheme(dark ? "light" : "dark")}
          className="group inline-flex h-11 shrink-0 items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <span
            aria-hidden="true"
            className="relative flex h-7 w-14 items-center justify-between rounded-full border border-blue-200 bg-blue-50 px-1.5 shadow-inner transition-colors group-hover:border-primary dark:border-slate-500 dark:bg-background motion-reduce:transition-none"
          >
            <span className="absolute left-0.5 size-[22px] rounded-full bg-accent-light shadow-sm transition-transform duration-200 dark:translate-x-7 dark:bg-primary motion-reduce:transition-none" />
            <Sun className="relative size-3.5 text-accent-foreground dark:text-muted-foreground" />
            <Moon className="relative size-3.5 text-slate-500 dark:text-white" />
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" align="end">
        {t(dark ? "nav.switchToLight" : "nav.switchToDark")}
      </TooltipContent>
    </Tooltip>
  );
}
