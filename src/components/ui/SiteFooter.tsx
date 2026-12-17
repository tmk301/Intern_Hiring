import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

export const SiteFooter = () => {
  const { pathname } = useLocation();
  const { t } = useTranslation();

  // Home controls footer visibility and copy through Sanity.
  return pathname === "/" ? null : <CopyrightFooter text={t("home.footer")} />;
};

export const CopyrightFooter = ({ text }: { text: string }) => (
  <footer className="border-t bg-white py-6">
    <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
      {text}
    </div>
  </footer>
);
