import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

const ROUTES_WITH_CUSTOM_FOOTER = new Set(["/", "/purchase", "/membership"]);

export const SiteFooter = () => {
  const { pathname } = useLocation();
  const { t } = useTranslation();

  if (ROUTES_WITH_CUSTOM_FOOTER.has(pathname)) {
    return null;
  }

  return (
    <footer className="border-t bg-white py-6">
      <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
        {t("home.footer")}
      </div>
    </footer>
  );
};
