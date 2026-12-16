import { MemberBadge } from "@/components/MemberBadge";
import { isUserMember } from "@/lib/api";
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { LogOut, User as UserIcon, Menu, Crown, FlaskConical } from "lucide-react";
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
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { isAdminRole, isCandidateRole, isModeratorRole, isRecruiterRole } from "@/lib/roles";
import { normalizeLanguage } from "@/lib/i18n";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { NotificationButton } from "./NotificationButton";
import { SanityNavbarItem, useSanityManagedInterface } from "@/lib/sanityInterfaceText";
import { useTestMode } from "@/hooks/useTestMode";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type NavbarDisplayItem = SanityNavbarItem & {
  label: string;
};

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
  const showProfileLink = location.pathname !== "/profile";
  const showRecruitmentNavItem = !isAuthenticated || isCandidateRole(user?.role);
  const isEnglish = normalizeLanguage(i18n.resolvedLanguage || i18n.language) === "en";

  const roleNavLinks = [
    { visible: isAdminRole(user?.role) && location.pathname !== "/admin", to: "/admin", label: t("nav.admin") },
    { visible: isRecruiterRole(user?.role) && location.pathname !== "/recruiter", to: "/recruiter", label: t("nav.recruiter") },
    { visible: isModeratorRole(user?.role) && location.pathname !== "/moderator", to: "/moderator", label: t("nav.moderator") },
    { visible: isCandidateRole(user?.role) && location.pathname !== "/applications", to: "/applications", label: t("nav.candidate") },
    { visible: isCandidateRole(user?.role) && location.pathname !== "/blind-passport", to: "/blind-passport", label: t("blindPassport.navLabel") },
  ].filter((item) => item.visible);

  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  const handleLogoutClick = () => {
    setIsLogoutDialogOpen(true);
  };

  const confirmLogout = () => {
    setIsLogoutDialogOpen(false);
    logout();
    navigate("/");
  };

  const defaultNavItems: NavbarDisplayItem[] = [
    { label: t("nav.about"), targetId: "gioi-thieu" },
    { label: t("nav.featured"), targetId: "viec-lam-noi-bat" },
    { label: t("nav.partners"), targetId: "doi-tac" },
    ...(showRecruitmentNavItem ? [{ label: t("nav.recruitment"), targetId: "tuyen-dung" }] : []),
  ];

  const customNavItems: NavbarDisplayItem[] = (navbar.items || [])
    .filter((item) => item.isVisible !== false && Boolean(item.path || item.targetId))
    .map((item) => ({
      ...item,
      label: isEnglish
        ? item.labelEn || item.label || item.labelVi || ""
        : item.labelVi || item.label || item.labelEn || "",
    }))
    .filter((item) => Boolean(item.label));

  const navItems = navbar.isEnabled ? customNavItems : defaultNavItems;

  const scrollToSection = (targetId?: string) => {
    if (window.location.pathname !== "/") {
      navigate("/");
    }

    window.setTimeout(() => {
      if (!targetId) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const target = document.getElementById(targetId);
      if (!target) return;

      const navbarOffset = 80;
      const targetTop = target.getBoundingClientRect().top + window.scrollY - navbarOffset;
      window.scrollTo({ top: Math.max(targetTop, 0), behavior: "smooth" });
    }, 80);
  };

  const handleNavItem = (item: NavbarDisplayItem) => {
    if (item.path) {
      navigate(item.path);
      return;
    }

    scrollToSection(item.targetId);
  };

  const brandName = navbar.isEnabled
    ? (isEnglish
        ? navbar.brandNameEn || navbar.brandName || navbar.brandNameVi || "InternHiring"
        : navbar.brandNameVi || navbar.brandName || navbar.brandNameEn || "InternHiring")
    : "InternHiring";

  return (
    <nav
      className="fixed left-0 right-0 top-0 z-50 w-full border-b shadow-sm"
      style={{backgroundColor: navbar.isEnabled ? navbar.backgroundColor || "#ffffff" : "#ffffff"}}
    >
      <div className="container mx-auto relative flex h-16 items-center px-4">
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" className="flex shrink-0 items-center" onClick={() => scrollToSection()}>
            <span className="font-bold text-xl text-primary">{brandName}</span>
          </button>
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

        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 xl:flex 2xl:gap-10">
          {navItems.map((item) => (
            <button
              key={String("path" in item ? item.path : item.targetId)}
              type="button"
              onClick={() => handleNavItem(item)}
              className="whitespace-nowrap px-2 text-center text-sm font-semibold text-black transition hover:text-primary"
              style={{color: item.textColor || (navbar.isEnabled ? navbar.textColor : undefined)}}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-3">
          <div className="hidden items-center gap-3 xl:flex">
            {isAuthenticated ? (
              <>
                <NotificationButton user={user} token={token} />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex cursor-pointer items-center gap-2 rounded-full transition hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={user?.avatarUrl} />
                        <AvatarFallback>
                          {user?.firstName?.charAt(0) || <UserIcon className="h-4 w-4" />}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium flex items-center gap-2">{user?.firstName}{canPurchaseMembership && hasMember && <MemberBadge size="sm" />}</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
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
                    {canPurchaseMembership && (
                      <DropdownMenuItem
                        asChild
                        className="cursor-pointer gap-2 font-medium text-primary hover:bg-primary/5 hover:text-primary-dark focus:bg-primary/5 focus:text-primary-dark"
                      >
                        <Link to="/purchase">
                          <Crown className="h-4 w-4 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                          <span>{membershipLabel}</span>
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      className="focus:bg-red-600 focus:text-white hover:bg-red-600 hover:text-white dark:focus:bg-red-700 dark:hover:bg-red-700 cursor-pointer text-slate-700 dark:text-slate-200"
                      onSelect={(e) => {
                        e.preventDefault();
                        handleLogoutClick();
                      }}
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      {t("nav.logout")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <>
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

          <div className="xl:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={t("nav.menu")}>
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </Button>
              </SheetTrigger>

              <SheetContent side="right" className="w-64">
                <SheetHeader className="sr-only">
                  <SheetTitle>{brandName}</SheetTitle>
                  <SheetDescription>{t("nav.menu")}</SheetDescription>
                </SheetHeader>
                <div className="mt-6 flex flex-col gap-4">
                  <LanguageSwitcher />

                  {navItems.map((item) => (
                    <SheetClose asChild key={String("path" in item ? item.path : item.targetId)}>
                      <button
                        type="button"
                        onClick={() => handleNavItem(item)}
                        className="w-full text-left text-base font-semibold"
                        style={{color: item.textColor || (navbar.isEnabled ? navbar.textColor : undefined)}}
                      >
                        {item.label}
                      </button>
                    </SheetClose>
                  ))}

                  <div className="border-t pt-4">
                    {isAuthenticated ? (
                      <>
                        <div className="mb-2">
                          <NotificationButton user={user} token={token} mobile />
                        </div>
                        {roleNavLinks.map((link) => (
                          <SheetClose asChild key={link.to}>
                            <Link to={link.to} className="mb-2 flex items-center gap-2 rounded-md p-2 hover:bg-muted transition">
                              <UserIcon className="h-4 w-4" />
                              <span className="text-sm font-medium">{link.label}</span>
                            </Link>
                          </SheetClose>
                        ))}
                        {showProfileLink && (
                          <SheetClose asChild>
                            <Link to="/profile" className="flex items-center gap-2 mb-2 rounded-md p-2 hover:bg-muted transition">
                              <Avatar className="h-8 w-8">
                                <AvatarImage src={user?.avatarUrl} />
                                <AvatarFallback>
                                  {user?.firstName?.charAt(0) || <UserIcon className="h-4 w-4" />}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-sm font-medium flex items-center gap-2">{user?.firstName}{canPurchaseMembership && hasMember && <MemberBadge size="sm" />}</span>
                            </Link>
                          </SheetClose>
                        )}
                        {canPurchaseMembership && (
                          <SheetClose asChild>
                            <Link
                              to="/purchase"
                              className="mb-2 flex items-center gap-2 rounded-md p-2 font-medium text-primary transition hover:bg-primary/5"
                            >
                              <Crown className="h-4 w-4 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                              <span className="text-sm">{membershipLabel}</span>
                            </Link>
                          </SheetClose>
                        )}
                        <SheetClose asChild>
                          <Button onClick={handleLogoutClick} className="w-full">
                            {t("nav.logout")}
                          </Button>
                        </SheetClose>
                      </>
                    ) : (
                      <>
                        <SheetClose asChild>
                          <Button
                            variant="cta"
                            className="w-full mb-2 bg-primary text-primary-foreground hover:bg-primary-dark"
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
                      </>
                    )}
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>

      <Dialog open={isLogoutDialogOpen} onOpenChange={setIsLogoutDialogOpen}>
        <DialogContent className="max-w-[400px] rounded-xl" onOpenAutoFocus={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">
              {t("nav.logoutConfirmTitle")}
            </DialogTitle>
            <DialogDescription className="text-sm mt-1 text-slate-500">
              {t("nav.logoutConfirmDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setIsLogoutDialogOpen(false)} className="w-auto px-4 border-slate-200 hover:bg-slate-50 hover:text-slate-900">
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" onClick={confirmLogout} className="w-auto px-4 bg-red-600 hover:bg-red-700 text-white border-transparent">
              {t("nav.logout")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </nav>
  );
};

export default Navbar;
