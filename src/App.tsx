import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { RoleRoute } from "./components/auth/RoleRoute";
import Navbar from "./components/ui/Navbar";
import { SiteFooter } from "./components/ui/SiteFooter";
import { USER_ROLES } from "./lib/roles";
import { SanityCustomSections } from "./components/sanity/SanityPageSections";
import { useSanityManagedInterface } from "./lib/sanityInterfaceText";
import { LoadingScreen } from "./components/ui/LoadingScreen";
import { defaultLoadingScreenConfig, loadManagedSiteConfig, type LoadingScreenConfig } from "./lib/siteConfig";
import { globalLoadingEvents } from "./lib/globalLoading";

import { NetworkProvider } from "./features/network/NetworkProvider";
const FloatingChatDock = lazy(() =>
  import("./features/network/FloatingChatDock").then((m) => ({ default: m.FloatingChatDock })),
);
const NetworkRoutes = lazy(() => import("./features/network/NetworkRoutes"));
const FeedPage = lazy(() => import("./features/network/NetworkRoutes").then((m) => ({ default: m.FeedPage })));
const MessagesPage = lazy(() => import("./features/network/NetworkRoutes").then((m) => ({ default: m.MessagesPage })));
const NotificationsPage = lazy(() => import("./pages/Notifications"));
const SearchPage = lazy(() => import("./pages/Search"));

const Home = lazy(() => import("./pages/Home"));
const Jobs = lazy(() => import("./pages/Jobs"));
const JobDetail = lazy(() => import("./pages/JobDetail"));
const MicroTaskWorkspacePage = lazy(() => import("./features/microtask/MicroTaskWorkspacePage"));
const Auth = lazy(() => import("./pages/Auth"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Profile = lazy(() => import("./pages/Profile"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const Purchase = lazy(() => import("./pages/Purchase"));
const ResetPasswordPage = lazy(() => import("./pages/ResetPassword"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminCompanyReview = lazy(() => import("./pages/AdminCompanyReview"));
const AdminUserProfile = lazy(() => import("./pages/AdminUserProfile"));
const CompanyProfile = lazy(() => import("./pages/CompanyProfile"));
const RecruiterDashboard = lazy(() => import("./pages/RecruiterDashboard"));
const HiringStudioPage = lazy(() => import("./features/studio/HiringStudioPage"));
const BlindPassportPage = lazy(() => import("./features/passport/BlindPassportPage"));
const RecruiterVerification = lazy(() => import("./pages/RecruiterVerification"));
const ModeratorDashboard = lazy(() => import("./pages/ModeratorDashboard"));
const Applications = lazy(() => import("./pages/Applications"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const RestrictedAccountBanner = () => {
  const { restrictedMessage } = useAuth();
  const { t } = useTranslation();

  if (!restrictedMessage) return null;

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <div className="container mx-auto flex items-center gap-2">
        <AlertTriangle className="h-4 w-4" />
        <span>{t(restrictedMessage)}</span>
      </div>
    </div>
  );
};

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

export const getNormalizedRoutePath = (pathname: string): string => {
  if (pathname === "/" || pathname === "") return "/";
  if (pathname.startsWith("/jobs/")) return "/jobs/:jobId";
  if (pathname.startsWith("/companies/")) return "/companies/:companyId";
  if (pathname.startsWith("/users/")) return "/users/:userId";
  if (pathname.startsWith("/admin/users/")) return "/admin/users/:userId";
  if (pathname.startsWith("/admin/company-reviews/")) return "/admin/company-reviews/:applicationId";
  return pathname;
};

const managedPageRoutes = new Set([
  "/", "/jobs", "/jobs/:jobId", "/profile", "/applications", "/recruiter-verification", "/companies/:companyId", "/reset-password", "/admin", "/admin/users/:userId", "/admin/company-reviews/:applicationId", "/recruiter", "/moderator",
]);

const SanityContentGate = ({ children }: { children: React.ReactNode }) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const normalizedPath = getNormalizedRoutePath(pathname);
  const routePath = managedPageRoutes.has(normalizedPath) ? normalizedPath : "/";
  const homeInterface = useSanityManagedInterface("/");
  const routeInterface = useSanityManagedInterface(routePath);
  const [loadingConfig, setLoadingConfig] = useState<LoadingScreenConfig>(defaultLoadingScreenConfig);
  const [routeLoading, setRouteLoading] = useState(false);
  const [actionLoadingCount, setActionLoadingCount] = useState(0);
  const [actionOverlayVisible, setActionOverlayVisible] = useState(false);
  const prevPathnameRef = useRef(pathname);
  const loadingConfigRef = useRef(loadingConfig);
  const actionStartedAtRef = useRef(0);

  useEffect(() => {
    loadingConfigRef.current = loadingConfig;
  }, [loadingConfig]);

  useEffect(() => {
    let cancelled = false;

    loadManagedSiteConfig()
      .then((config) => {
        if (!cancelled) setLoadingConfig(config.loadingScreen);
      })
      .catch(() => {
        if (!cancelled) setLoadingConfig(defaultLoadingScreenConfig);
      });

    const handleConfigUpdate = (event: Event) => {
      const config = (event as CustomEvent).detail;
      if (config?.loadingScreen) setLoadingConfig(config.loadingScreen);
    };

    window.addEventListener("managed-site-config-updated", handleConfigUpdate);

    return () => {
      cancelled = true;
      window.removeEventListener("managed-site-config-updated", handleConfigUpdate);
    };
  }, []);

  useEffect(() => {
    if (prevPathnameRef.current === pathname) {
      return;
    }
    prevPathnameRef.current = pathname;

    const currentConfig = loadingConfigRef.current;
    if (!currentConfig.showOnNavigation) return;

    setRouteLoading(true);
    const timeoutId = window.setTimeout(() => {
      setRouteLoading(false);
    }, currentConfig.overlayMinimumMs);

    return () => window.clearTimeout(timeoutId);
  }, [pathname]);

  useEffect(() => {
    const handleStart = () => setActionLoadingCount((current) => current + 1);
    const handleEnd = () => setActionLoadingCount((current) => Math.max(0, current - 1));

    window.addEventListener(globalLoadingEvents.start, handleStart);
    window.addEventListener(globalLoadingEvents.end, handleEnd);

    return () => {
      window.removeEventListener(globalLoadingEvents.start, handleStart);
      window.removeEventListener(globalLoadingEvents.end, handleEnd);
    };
  }, []);

  useEffect(() => {
    if (!loadingConfig.showOnMajorActions) {
      setActionOverlayVisible(false);
      return;
    }

    if (actionLoadingCount > 0) {
      if (!actionOverlayVisible) {
        actionStartedAtRef.current = Date.now();
        setActionOverlayVisible(true);
      }
      return;
    }

    if (!actionOverlayVisible) return;

    const elapsedMs = Date.now() - actionStartedAtRef.current;
    const remainingMs = Math.max(0, loadingConfig.overlayMinimumMs - elapsedMs);
    const timeoutId = window.setTimeout(() => {
      setActionOverlayVisible(false);
    }, remainingMs);

    return () => window.clearTimeout(timeoutId);
  }, [actionLoadingCount, actionOverlayVisible, loadingConfig.overlayMinimumMs, loadingConfig.showOnMajorActions]);

  if (homeInterface.isLoading || routeInterface.isLoading) {
    return <LoadingScreen config={loadingConfig} label={t("app.loadingInterface")} />;
  }

  const showOverlay = routeLoading || actionOverlayVisible;

  return (
    <>
      {children}
      {showOverlay && (
        <div className="fixed inset-0 z-[100]">
          <LoadingScreen config={loadingConfig} label={t("app.processingOverlay")} />
        </div>
      )}
    </>
  );
};

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Sonner />
          <BrowserRouter>
            <NetworkProvider>
            <ScrollToTop />
            <SanityContentGate>
              <Navbar />
              <div className="flex min-h-screen flex-col pt-16">
                <RestrictedAccountBanner />
                <div className="flex flex-1 flex-col">
                  <Suspense fallback={<LoadingScreen />}>
                    <Routes>
                      <Route path="/" element={<Home />} />
                      <Route path="/jobs" element={<Jobs />} />
                      <Route path="/jobs/:jobId" element={<JobDetail />} />
                      <Route path="/jobs/:jobId/micro-task" element={<MicroTaskWorkspacePage />} />
                      <Route path="/auth" element={<Auth />} />
                      <Route path="/login" element={<Login />} />
                      <Route path="/register" element={<Register />} />
                      <Route path="/search" element={<SearchPage />} />
                      <Route path="/feed" element={<RoleRoute><FeedPage /></RoleRoute>} />
                      <Route path="/network/*" element={<RoleRoute><NetworkRoutes /></RoleRoute>} />
                      <Route path="/messages" element={<RoleRoute><MessagesPage /></RoleRoute>} />
                      <Route path="/messages/:threadId" element={<RoleRoute><MessagesPage /></RoleRoute>} />
                      <Route path="/notifications" element={<RoleRoute><NotificationsPage /></RoleRoute>} />
                      <Route path="/profile" element={<Profile />} />
                      <Route path="/users/:userId" element={<RoleRoute><UserProfile /></RoleRoute>} />
                      <Route path="/purchase" element={<Purchase />} />
                      <Route path="/membership" element={<Purchase />} />
                      <Route path="/companies/:companyId" element={<CompanyProfile />} />
                      <Route path="/reset-password" element={<ResetPasswordPage />} />
                      <Route path="/admin" element={<RoleRoute allowedRoles={[USER_ROLES.ADMIN]}><AdminDashboard /></RoleRoute>} />
                      <Route path="/admin/users/:userId" element={<RoleRoute allowedRoles={[USER_ROLES.ADMIN]}><AdminUserProfile /></RoleRoute>} />
                      <Route path="/admin/company-reviews/:applicationId" element={<RoleRoute allowedRoles={[USER_ROLES.ADMIN, USER_ROLES.MODERATOR]}><AdminCompanyReview /></RoleRoute>} />
                      <Route path="/recruiter" element={<RoleRoute allowedRoles={[USER_ROLES.RECRUITER]}><RecruiterDashboard /></RoleRoute>} />
                      <Route path="/recruiter/studio" element={<RoleRoute allowedRoles={[USER_ROLES.RECRUITER]}><HiringStudioPage /></RoleRoute>} />
                      <Route path="/recruiter/studio/:jobId" element={<RoleRoute allowedRoles={[USER_ROLES.RECRUITER]}><HiringStudioPage /></RoleRoute>} />
                      <Route path="/blind-passport" element={<RoleRoute allowedRoles={[USER_ROLES.CANDIDATE]}><BlindPassportPage /></RoleRoute>} />
                      <Route path="/recruiter-verification" element={<RoleRoute allowedRoles={[USER_ROLES.CANDIDATE, USER_ROLES.RECRUITER]}><RecruiterVerification /></RoleRoute>} />
                      <Route path="/moderator" element={<RoleRoute allowedRoles={[USER_ROLES.MODERATOR]}><ModeratorDashboard /></RoleRoute>} />
                      <Route path="/applications" element={<RoleRoute allowedRoles={[USER_ROLES.CANDIDATE]}><Applications /></RoleRoute>} />
                      {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </Suspense>
                </div>
                <SanityCustomSections />
                <SiteFooter />
              </div>
              <Suspense fallback={null}>
                <FloatingChatDock />
              </Suspense>
            </SanityContentGate>
            </NetworkProvider>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
