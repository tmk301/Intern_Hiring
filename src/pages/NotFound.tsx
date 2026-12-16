import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

const NotFound = () => {
  const { t } = useTranslation();

  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-4 py-16">
      <div className="text-center">
        <h1 className="mb-4 text-5xl font-extrabold text-primary">404</h1>
        <p className="mb-6 text-lg text-slate-600">{t("notFound.message")}</p>
        <Link to="/" className="font-medium text-primary underline hover:text-primary-dark">
          {t("notFound.returnHome")}
        </Link>
      </div>
    </main>
  );
};

export default NotFound;
