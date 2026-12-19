import { isUserMember } from "@/lib/api";
import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Bell,
  BriefcaseBusiness,
  ChevronRight,
  Crown,
  FlaskConical,
  Home,
  LayoutGrid,
  LogOut,
  type LucideIcon,
  Menu,
  MessageSquare,
  Search,
  Shield,
  ShieldCheck,
  User as UserIcon,
  UsersRound,
  Wand2,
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
import { getRoleBadgeClassName, normalizeRoleName } from "@/lib/dashboardStyles";
import { normalizeLanguage } from "@/lib/i18n";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { useNetwork } from "@/features/network/hooks";
import { countNotificationUnreadMessages } from "@/features/network/presenceUtils";
import { useNotificationDocumentBadge, useNotifications } from "@/hooks/useNotifications";
import { useTestMode } from "@/hooks/useTestMode";
import { useSanityManagedInterface } from "@/lib/sanityInterfaceText";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type NavCenterItem = {
  key: string;
  to: string;
  label: string;
  Icon: LucideIcon;
  visible: boolean;
  active: boolean;
  badge?: number;
};

const formatBadgeCount = (count: number) => (count > 99 ? "99+" : String(count));

const Navbar = () => {
  const { user, token, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const hasMember = isUserMember(user);
  const testMode = useTestMode();
  const isRecruiter = isRecruiterRole(user?.role);
  const canPurchaseMembership = isCandidateRole(user?.role) || isRecruiter;
  const membershipLabel = isRecruiter
    ? t(hasMember ? "nav.partnerPlan" : "nav.upgradePartner")
    : t(hasMember ? "nav.membership" : "nav.upgradeMembership");
  const { navbar } = useSanityManagedInterface("/");
  const isEnglish = normalizeLanguage(i18n.resolvedLanguage || i18n.language) === "en";
  const accountFullName =
    [user?.lastName, user?.firstName].filter(Boolean).join(" ").trim() ||
    user?.email ||
    t("nav.profile");

  const network = useNetwork();
  const unreadMessages = countNotificationUnreadMessages(network.inbox);
  const { unreadCount: unreadNotifications } = useNotifications(user, token);
  useNotificationDocumentBadge(isAuthenticated ? unreadNotifications : 0);

  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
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
    setIsMobileMenuOpen(false);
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

  const roleNavLinks = [
    { visible: isCandidateRole(user?.role), to: "/applications", label: t("nav.candidate"), Icon: UserIcon, iconColor: "text-emerald-600" },
    { visible: isCandidateRole(user?.role), to: "/blind-passport", label: t("blindPassport.navLabel"), Icon: ShieldCheck, iconColor: "text-primary" },
    { visible: isAdminRole(user?.role), to: "/admin", label: t("nav.admin"), Icon: Shield, iconColor: "text-red-600" },
    { visible: isRecruiterRole(user?.role), to: "/recruiter", label: t("nav.recruiter"), Icon: BriefcaseBusiness, iconColor: "text-blue-600" },
    { visible: isRecruiterRole(user?.role), to: "/recruiter/studio", label: t("nav.aiJobDraft"), Icon: Wand2, iconColor: "text-primary" },
    { visible: isModeratorRole(user?.role), to: "/moderator", label: t("nav.moderator"), Icon: ShieldCheck, iconColor: "text-purple-600" },
  ].filter((item) => item.visible);

  return (
    <nav
      className="fixed left-0 right-0 top-0 z-50 w-full border-b border-border shadow-sm"
      style={{ backgroundColor: navbar.isEnabled ? navbar.backgroundColor || "#ffffff" : "#ffffff" }}
    >
      <div className="container mx-auto flex h-16 items-center justify-between gap-3 px-4">
        {/* Left: InternHiring logo (→ /) + Test Mode badge + Global Search box */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className="flex shrink-0 items-center font-bold text-xl tracking-tight text-primary transition hover:opacity-90"
            >
              {brandName}
            </Link>
            {testMode && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400 bg-[#E7B008]/25 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wide text-[#252D37]">
                    <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{t("testMode.badge")}</span>
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                  {t("testMode.navbarTooltip")}
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className={cn(
              "group relative hidden h-9 items-center overflow-hidden rounded-full border border-border bg-secondary/70 transition-[width,background-color,border-color,box-shadow] duration-300 ease-out md:flex",
              searchQuery.trim()
                ? "w-[250px] border-primary/40 bg-white shadow-sm xl:w-[240px] 2xl:w-[290px]"
                : "w-9 hover:w-[250px] hover:border-primary/40 hover:bg-white hover:shadow-sm focus-within:w-[250px] focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/20 xl:hover:w-[240px] xl:focus-within:w-[240px] 2xl:hover:w-[290px] 2xl:focus-within:w-[290px]",
            )}
            role="search"
          >
            <button
              type="button"
              aria-label={t("nav.search")}
              onClick={() => searchInputRef.current?.focus()}
              className="flex h-9 w-9 shrink-0 items-center justify-center text-slate-600 transition-colors group-hover:text-primary group-focus-within:text-primary"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <Input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              maxLength={120}
              className={cn(
                "h-9 min-w-0 flex-1 border-0 bg-transparent pl-0 pr-3 text-sm shadow-none transition-opacity duration-200 focus-visible:ring-0",
                searchQuery.trim()
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
              )}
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

            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex h-16 min-w-[76px] flex-col items-center justify-center gap-1 border-b-2 border-transparent px-2.5 text-[11px] font-medium text-slate-600 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary data-[state=open]:text-primary"
                >
                  <LayoutGrid className="h-5 w-5" aria-hidden="true" />
                  <span>{t("nav.more")}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" sideOffset={6} className="w-60 rounded-xl p-3 text-center">
                <p className="text-sm text-muted-foreground">{t("nav.moreComingSoon")}</p>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {/* Right: Account/Guest actions + LanguageSwitcher + Mobile Sheet */}
        <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3">
          <div className={cn("order-last xl:order-none", !isAuthenticated && "hidden xl:block")}>
            {isAuthenticated ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("nav.accountMenu")}
                    className={cn(
                      "group flex h-16 min-w-[56px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 border-b-2 px-2 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary data-[state=open]:text-primary xl:min-w-[64px]",
                      location.pathname === "/profile"
                        ? "border-primary text-primary"
                        : "border-transparent text-slate-600 hover:text-primary",
                    )}
                  >
                    <span className="flex h-5 items-center justify-center">
                      <Avatar className="h-6 w-6 border border-border transition-colors group-hover:border-primary/50 group-data-[state=open]:border-primary">
                        <AvatarImage src={user?.avatarUrl} alt={accountFullName} />
                        <AvatarFallback className="bg-primary/10 text-[11px] font-semibold text-primary">
                          {user?.firstName?.charAt(0) || <UserIcon className="h-3.5 w-3.5" />}
                        </AvatarFallback>
                      </Avatar>
                    </span>
                    <span>{t("nav.me")}</span>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side="bottom"
                  align="center"
                  sideOffset={6}
                  collisionPadding={12}
                  className="w-64 rounded-xl p-1.5 shadow-lg"
                >
                  <DropdownMenuItem
                    asChild
                    className="mb-1 cursor-pointer p-2 hover:border-primary hover:bg-white hover:text-foreground focus:border-primary focus:bg-white focus:text-foreground data-[highlighted]:border-primary data-[highlighted]:bg-white data-[highlighted]:text-foreground"
                  >
                    <Link
                      to="/profile"
                      className="group flex w-full items-center gap-2.5 rounded-lg border border-border bg-white p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Avatar className="h-10 w-10 shrink-0 border border-border">
                        <AvatarImage src={user?.avatarUrl} alt={accountFullName} />
                        <AvatarFallback className="bg-primary/10 text-sm font-semibold text-primary">
                          {user?.firstName?.charAt(0) || <UserIcon className="h-4 w-4" />}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <p className="truncate text-sm font-bold leading-tight text-foreground">{accountFullName}</p>
                        </div>
                        {user?.email && (
                          <p className="mt-0.5 truncate text-xs leading-tight text-muted-foreground">{user.email}</p>
                        )}
                        {user?.role && (
                          <span
                            className={cn(
                              "mt-1 inline-flex items-center rounded-full border px-2 py-0 text-[10px] font-semibold leading-4",
                              getRoleBadgeClassName(user.role),
                            )}
                          >
                            {t(`role.${normalizeRoleName(user.role)}`, { defaultValue: user.role })}
                          </span>
                        )}
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </DropdownMenuItem>

                  {roleNavLinks.map((link) => (
                    <DropdownMenuItem key={link.to} asChild className="cursor-pointer rounded-md px-2.5 py-1.5 hover:[&_svg]:text-white focus:[&_svg]:text-white data-[highlighted]:[&_svg]:text-white">
                      <Link
                        to={link.to}
                        aria-current={location.pathname === link.to ? "page" : undefined}
                        className="group flex w-full items-center justify-between"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <link.Icon className={cn("h-4 w-4 shrink-0 group-hover:!text-white group-focus:!text-white group-data-[highlighted]:!text-white", link.iconColor)} aria-hidden="true" />
                          <span>{link.label}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:!text-white group-focus:!text-white group-data-[highlighted]:!text-white" aria-hidden="true" />
                      </Link>
                    </DropdownMenuItem>
                  ))}
                  {canPurchaseMembership && (
                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer gap-2 rounded-md px-2.5 py-1.5 font-medium text-primary hover:bg-primary hover:text-primary-foreground hover:[&_svg]:text-white focus:bg-primary focus:text-primary-foreground focus:[&_svg]:text-white data-[highlighted]:bg-primary data-[highlighted]:text-primary-foreground data-[highlighted]:[&_svg]:text-white"
                    >
                      <Link to="/purchase" className="group flex w-full items-center justify-between">
                        <span className="flex min-w-0 items-center gap-2">
                          <Crown className="h-4 w-4 shrink-0 text-amber-600 group-hover:!text-white group-focus:!text-white group-data-[highlighted]:!text-white" aria-hidden="true" />
                          <span>{membershipLabel}</span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:!text-white group-focus:!text-white group-data-[highlighted]:!text-white" aria-hidden="true" />
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="my-1" />
                  <DropdownMenuItem
                    className="cursor-pointer rounded-md px-2.5 py-1.5 text-slate-700 hover:bg-destructive hover:text-destructive-foreground focus:bg-destructive focus:text-destructive-foreground data-[highlighted]:bg-destructive data-[highlighted]:text-destructive-foreground"
                    onSelect={handleLogoutClick}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    {t("nav.logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="hidden items-center gap-3 xl:flex">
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
                  className="w-28 border-primary bg-white text-primary hover:border-primary hover:bg-primary hover:text-primary-foreground"
                  onClick={() => navigate("/register")}
                >
                  {t("nav.register")}
                </Button>
              </div>
            )}
          </div>
          <div className="hidden xl:block">
            <LanguageSwitcher variant="navbar" />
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

            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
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
                          className="w-full border-primary bg-white text-primary hover:border-primary hover:bg-primary hover:text-primary-foreground"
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
              className="w-auto border-slate-200 px-4"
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
