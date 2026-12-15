import { MemberBadge } from "@/components/MemberBadge";
import { isUserMember } from "@/lib/api";
import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Bell,
  Briefcase,
  BriefcaseBusiness,
  Crown,
  Flag,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Sparkles,
  User as UserIcon,
  UsersRound,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isAdminRole, isCandidateRole, isModeratorRole, isRecruiterRole } from "@/lib/roles";
import { normalizeLanguage } from "@/lib/i18n";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useNetwork } from "@/features/network/hooks";
import { useNotificationDocumentBadge, useNotifications } from "@/hooks/useNotifications";
import { useSanityManagedInterface } from "@/lib/sanityInterfaceText";
import { cn } from "@/lib/utils";

type NavCenterItem = {
  key: string;
  to: string;
  label: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  active: boolean;
  badge?: number;
  visible: boolean;
};

type MoreMenuItem = {
  key: string;
  to: string;
  label: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  visible: boolean;
};

const formatBadgeCount = (count: number) => (count > 99 ? "99+" : String(count));

const Navbar = () => {
  const { user, token, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const hasMember = isUserMember(user);
  const membershipLabel = t(hasMember ? "nav.membership" : "nav.upgradeMembership");
  const { navbar } = useSanityManagedInterface("/");
  const showProfileLink = location.pathname !== "/profile";
  const isEnglish = normalizeLanguage(i18n.resolvedLanguage || i18n.language) === "en";

  const network = useNetwork();
  const unreadMessages = network.inbox.reduce((total, item) => total + item.unread, 0);
  const { unreadCount: unreadNotifications } = useNotifications(user, token);
  useNotificationDocumentBadge(isAuthenticated ? unreadNotifications : 0);

  const [searchQuery, setSearchQuery] = useState("");
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  useEffect(() => {
    if (location.pathname === "/search") {
      const q = new URLSearchParams(location.search).get("q") || "";
      setSearchQuery(q);
    }
  }, [location.pathname, location.search]);

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  };

  const handleLogoutClick = () => {
    setIsLogoutDialogOpen(true);
  };

  const confirmLogout = () => {
    setIsLogoutDialogOpen(false);
    logout();
    navigate("/");
  };

  const brandName = navbar.isEnabled
    ? (isEnglish
        ? navbar.brandNameEn || navbar.brandName || navbar.brandNameVi || "InternHiring"
        : navbar.brandNameVi || navbar.brandName || navbar.brandNameEn || "InternHiring")
    : "InternHiring";

  const canSearchSocial = isAuthenticated && network.enabled;
  const searchPlaceholder = t(
    canSearchSocial ? "nav.searchPlaceholderAuth" : "nav.searchPlaceholderGuest",
  );

  const centerNavItems: NavCenterItem[] = [
    {
      key: "home",
      to: "/feed",
      label: t("nav.home"),
      Icon: Home,
      active: location.pathname === "/feed",
      visible: network.enabled,
    },
    {
      key: "network",
      to: "/network",
      label: t("nav.network"),
      Icon: UsersRound,
      active:
        location.pathname === "/network" ||
        location.pathname.startsWith("/network/people") ||
        location.pathname.startsWith("/users/"),
      visible: network.enabled,
    },
    {
      key: "jobs",
      to: "/jobs",
      label: t("nav.jobs"),
      Icon: BriefcaseBusiness,
      active: location.pathname === "/jobs" || location.pathname.startsWith("/jobs/"),
      visible: true,
    },
    {
      key: "messages",
      to: "/messages",
      label: t("nav.messages"),
      Icon: MessageSquare,
      active: location.pathname === "/messages" || location.pathname.startsWith("/messages/"),
      badge: unreadMessages,
      visible: network.enabled,
    },
    {
      key: "notifications",
      to: "/notifications",
      label: t("nav.notifications"),
      Icon: Bell,
      active: location.pathname === "/notifications",
      badge: unreadNotifications,
      visible: true,
    },
  ].filter((item) => item.visible);

  // Extensible list for the "More" dropdown so future pages can be appended cleanly.
  const moreMenuItems: MoreMenuItem[] = [
    {
      key: "community-reports",
      to: "/network/reports",
      label: t("network.reports"),
      Icon: Flag,
      visible: network.enabled && (isAdminRole(user?.role) || isModeratorRole(user?.role)),
    },
    {
      key: "applications",
      to: "/applications",
      label: t("nav.candidate"),
      Icon: Briefcase,
      visible: isCandidateRole(user?.role),
    },
    {
      key: "membership",
      to: "/purchase",
      label: membershipLabel,
      Icon: Crown,
      visible: true,
    },
  ].filter((item) => item.visible);

  const isMoreActive = moreMenuItems.some((item) => location.pathname === item.to);

  const roleNavLinks = [
    { visible: isAdminRole(user?.role) && location.pathname !== "/admin", to: "/admin", label: t("nav.admin") },
    { visible: isRecruiterRole(user?.role) && location.pathname !== "/recruiter", to: "/recruiter", label: t("nav.recruiter") },
    { visible: isModeratorRole(user?.role) && location.pathname !== "/moderator", to: "/moderator", label: t("nav.moderator") },
  ].filter((item) => item.visible);

  return (
    <nav
      className="fixed left-0 right-0 top-0 z-50 w-full border-b border-border shadow-sm"
      style={{ backgroundColor: navbar.isEnabled ? navbar.backgroundColor || "#ffffff" : "#ffffff" }}
    >
      <div className="container mx-auto flex h-16 items-center justify-between gap-3 px-4">
        {/* Left: InternHiring logo (→ /) + Global Search box */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center font-bold text-xl tracking-tight text-primary transition hover:opacity-90"
          >
            {brandName}
          </Link>

          <form
            onSubmit={handleSearchSubmit}
            className="relative hidden w-full max-w-[260px] md:block lg:max-w-[280px] xl:max-w-[240px] 2xl:max-w-[300px]"
            role="search"
          >
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              maxLength={120}
              className="h-9 rounded-full border-border bg-secondary/70 pl-9 pr-3 text-sm transition-colors focus-visible:bg-white"
            />
          </form>
        </div>

        {/* Center: 6 icon-above-label social nav buttons (authenticated desktop only) */}
        {isAuthenticated && (
          <div className="hidden items-center justify-center gap-0.5 xl:flex">
            {centerNavItems.map(({ key, to, label, Icon, active, badge }) => (
              <Link
                key={key}
                to={to}
                className={cn(
                  "relative flex h-16 min-w-[76px] flex-col items-center justify-center gap-1 border-b-2 px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors",
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-slate-600 hover:text-primary",
                )}
              >
                <span className="relative inline-flex">
                  <Icon className="h-5 w-5" aria-hidden={true} />
                  {typeof badge === "number" && badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground ring-2 ring-white">
                      {formatBadgeCount(badge)}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </Link>
            ))}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "flex h-16 min-w-[76px] flex-col items-center justify-center gap-1 border-b-2 px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset",
                    isMoreActive
                      ? "border-primary text-primary"
                      : "border-transparent text-slate-600 hover:text-primary",
                  )}
                >
                  <LayoutGrid className="h-5 w-5" aria-hidden="true" />
                  <span>{t("nav.more")}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
                <DropdownMenuLabel className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("nav.moreSection")}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {moreMenuItems.map(({ key, to, label, Icon }) => (
                  <DropdownMenuItem key={key} asChild className="cursor-pointer gap-2 py-2">
                    <Link to={to}>
                      <Icon className="h-4 w-4 text-primary" aria-hidden={true} />
                      <span>{label}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled className="gap-2 py-2 text-xs text-muted-foreground">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{t("nav.moreComingSoon")}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* Right: Guest actions or Avatar + LanguageSwitcher + Mobile Sheet */}
        <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
          <div className="hidden items-center gap-3 xl:flex">
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex cursor-pointer items-center gap-2 rounded-full transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user?.avatarUrl} />
                      <AvatarFallback>
                        {user?.firstName?.charAt(0) || <UserIcon className="h-4 w-4" />}
                      </AvatarFallback>
                    </Avatar>
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      {user?.firstName}
                      {hasMember && <MemberBadge size="sm" />}
                    </span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-xl">
                  {roleNavLinks.map((link) => (
                    <DropdownMenuItem key={link.to} asChild>
                      <Link to={link.to}>{link.label}</Link>
                    </DropdownMenuItem>
                  ))}
                  {showProfileLink && (
                    <DropdownMenuItem asChild>
                      <Link to="/profile">{t("nav.profile")}</Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    asChild
                    className="cursor-pointer gap-2 font-medium text-primary hover:bg-primary/5 hover:text-primary-dark focus:bg-primary/5 focus:text-primary-dark"
                  >
                    <Link to="/purchase">
                      <Crown className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      <span>{membershipLabel}</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-slate-700 hover:bg-red-600 hover:text-white focus:bg-red-600 focus:text-white"
                    onSelect={(e) => {
                      e.preventDefault();
                      handleLogoutClick();
                    }}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    {t("nav.logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <>
                <Link
                  to="/jobs"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                    location.pathname.startsWith("/jobs")
                      ? "bg-primary/10 text-primary"
                      : "text-slate-700 hover:bg-secondary hover:text-primary",
                  )}
                >
                  <BriefcaseBusiness className="h-4 w-4" aria-hidden="true" />
                  <span>{t("nav.jobs")}</span>
                </Link>
                <Button
                  variant="cta"
                  size="sm"
                  className="w-28 bg-primary text-primary-foreground hover:bg-primary-dark"
                  onClick={() => navigate("/login")}
                >
                  {t("nav.login")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-28 border-primary bg-white text-primary hover:bg-primary/10 hover:text-primary"
                  onClick={() => navigate("/register")}
                >
                  {t("nav.register")}
                </Button>
              </>
            )}
            <LanguageSwitcher />
          </div>

          {/* Mobile quick search icon + Sheet menu (< xl) */}
          <div className="flex items-center gap-1 xl:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={t("nav.search")}
              onClick={() => navigate("/search")}
            >
              <Search className="h-5 w-5" aria-hidden="true" />
            </Button>

            {isAuthenticated && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="relative"
                aria-label={t("nav.notifications")}
                onClick={() => navigate("/notifications")}
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadNotifications > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground ring-2 ring-white">
                    {formatBadgeCount(unreadNotifications)}
                  </span>
                )}
              </Button>
            )}

            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("nav.menu")}>
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </Button>
              </SheetTrigger>

              <SheetContent side="right" className="w-72 overflow-y-auto">
                <SheetHeader className="sr-only">
                  <SheetTitle>{brandName}</SheetTitle>
                  <SheetDescription>{t("nav.menu")}</SheetDescription>
                </SheetHeader>

                <div className="mt-6 flex flex-col gap-4">
                  <LanguageSwitcher />

                  <form onSubmit={handleSearchSubmit} className="relative" role="search">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={searchPlaceholder}
                      aria-label={searchPlaceholder}
                      maxLength={120}
                      className="h-9 rounded-full bg-secondary/70 pl-9 pr-3 text-sm"
                    />
                  </form>

                  {isAuthenticated ? (
                    <>
                      <div className="space-y-1">
                        {centerNavItems.map(({ key, to, label, Icon, active, badge }) => (
                          <SheetClose asChild key={key}>
                            <Link
                              to={to}
                              className={cn(
                                "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition",
                                active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted",
                              )}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className="h-4 w-4" aria-hidden={true} />
                                <span>{label}</span>
                              </span>
                              {typeof badge === "number" && badge > 0 && (
                                <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-destructive-foreground">
                                  {formatBadgeCount(badge)}
                                </span>
                              )}
                            </Link>
                          </SheetClose>
                        ))}
                      </div>

                      <div className="border-t border-border pt-3">
                        <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t("nav.moreSection")}
                        </p>
                        <div className="space-y-1">
                          {moreMenuItems.map(({ key, to, label, Icon }) => (
                            <SheetClose asChild key={key}>
                              <Link
                                to={to}
                                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                              >
                                <Icon className="h-4 w-4 text-primary" aria-hidden={true} />
                                <span>{label}</span>
                              </Link>
                            </SheetClose>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1 border-t border-border pt-3">
                        {roleNavLinks.map((link) => (
                          <SheetClose asChild key={link.to}>
                            <Link
                              to={link.to}
                              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-muted"
                            >
                              <UserIcon className="h-4 w-4" aria-hidden="true" />
                              <span>{link.label}</span>
                            </Link>
                          </SheetClose>
                        ))}

                        {showProfileLink && (
                          <SheetClose asChild>
                            <Link
                              to="/profile"
                              className="flex items-center gap-2.5 rounded-lg px-3 py-2 transition hover:bg-muted"
                            >
                              <Avatar className="h-7 w-7">
                                <AvatarImage src={user?.avatarUrl} />
                                <AvatarFallback>
                                  {user?.firstName?.charAt(0) || <UserIcon className="h-4 w-4" />}
                                </AvatarFallback>
                              </Avatar>
                              <span className="flex items-center gap-1.5 text-sm font-medium">
                                {user?.firstName}
                                {hasMember && <MemberBadge size="sm" />}
                              </span>
                            </Link>
                          </SheetClose>
                        )}

                        <SheetClose asChild>
                          <Button onClick={handleLogoutClick} className="mt-2 w-full">
                            {t("nav.logout")}
                          </Button>
                        </SheetClose>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2 border-t border-border pt-4">
                      <SheetClose asChild>
                        <Link
                          to="/jobs"
                          className="mb-2 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-foreground transition hover:bg-muted"
                        >
                          <BriefcaseBusiness className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span>{t("nav.jobs")}</span>
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Button
                          variant="cta"
                          className="w-full bg-primary text-primary-foreground hover:bg-primary-dark"
                          onClick={() => navigate("/login")}
                        >
                          {t("nav.login")}
                        </Button>
                      </SheetClose>
                      <SheetClose asChild>
                        <Button
                          variant="outline"
                          className="w-full border-primary bg-white text-primary hover:bg-primary/10 hover:text-primary"
                          onClick={() => navigate("/register")}
                        >
                          {t("nav.register")}
                        </Button>
                      </SheetClose>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>

      <Dialog open={isLogoutDialogOpen} onOpenChange={setIsLogoutDialogOpen}>
        <DialogContent className="max-w-[400px] rounded-xl" onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">{t("nav.logoutConfirmTitle")}</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-slate-500">
              {t("nav.logoutConfirmDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsLogoutDialogOpen(false)}
              className="w-auto border-slate-200 px-4 hover:bg-slate-50 hover:text-slate-900"
            >
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={confirmLogout}
              className="w-auto border-transparent bg-red-600 px-4 text-white hover:bg-red-700"
            >
              {t("nav.logout")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </nav>
  );
};

export default Navbar;
