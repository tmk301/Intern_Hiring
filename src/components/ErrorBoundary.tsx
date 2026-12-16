import React from "react";
import i18n from "@/lib/i18n";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type ErrorBoundaryProps = {
  children: React.ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
  errorMessage: string;
};

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Uncaught application error:", error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: "" });
    window.location.assign("/");
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = i18n.t("app.errorBoundaryTitle", {
      defaultValue: i18n.resolvedLanguage === "en" ? "Something went wrong" : "Đã xảy ra lỗi hiển thị",
    });
    const description = i18n.t("app.errorBoundaryDescription", {
      defaultValue:
        i18n.resolvedLanguage === "en"
          ? "An unexpected error occurred while rendering this page. Please reload or return to the home page."
          : "Một lỗi không mong muốn vừa xảy ra khi hiển thị trang. Vui lòng tải lại trang hoặc quay về trang chủ.",
    });
    const reloadLabel = i18n.t("app.reloadPage", {
      defaultValue: i18n.resolvedLanguage === "en" ? "Reload page" : "Tải lại trang",
    });
    const homeLabel = i18n.t("notFound.returnHome", {
      defaultValue: i18n.resolvedLanguage === "en" ? "Return to Home" : "Về trang chủ",
    });

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-xl border bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
          {import.meta.env.DEV && this.state.errorMessage && (
            <pre className="mt-4 max-h-32 overflow-auto rounded-md bg-slate-100 p-2 text-left text-xs text-destructive">
              {this.state.errorMessage}
            </pre>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={this.handleGoHome}>
              <Home className="mr-2 h-4 w-4" />
              {homeLabel}
            </Button>
            <Button onClick={this.handleReload}>
              <RotateCcw className="mr-2 h-4 w-4" />
              {reloadLabel}
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
