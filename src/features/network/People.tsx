import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Ban,
  Building2,
  Check,
  Crown,
  MapPin,
  MessageSquare,
  Search,
  Send,
  Undo2,
  UserMinus,
  UserPlus,
  UserRound,
  UserRoundCheck,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { paginateItems } from "@/lib/pagination";
import { Tooltip, TooltipContent, TooltipPortal, TooltipTrigger } from "@/components/ui/tooltip";
import { companyApi, type CompanyProfile } from "@/api/company";
import type { Person, ProfileCounts } from "@/api/network";
import { CompanyLogo } from "@/components/CompanyLogo";
import { getRoleBadgeClassName, normalizeRoleName } from "@/lib/dashboardStyles";
import { parseJsonArray } from "@/lib/formatters";
import { isSafeImageUrl } from "@/lib/urlSafety";
import { cn } from "@/lib/utils";
import { useNetwork, useNetworkAction } from "./hooks";
import { ConfirmActionDialog, Notice } from "./NetworkLayout";

function getUserProfilePath(targetId: number, viewerId?: number) {
  return targetId === viewerId ? "/profile" : `/users/${targetId}`;
}

type CompanyAddressItem = {
  headOffice?: string;
  province?: string;
  district?: string;
  detail?: string;
  isDefault?: boolean;
};

function getHeadquartersAddress(company: CompanyProfile): string {
  const parsed = parseJsonArray<CompanyAddressItem>(company.addresses);
  const primary = parsed.find((a) => a.isDefault) || parsed[0];
  const detailed = [primary?.detail, primary?.district, primary?.province]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(", ");
  return detailed || primary?.headOffice?.trim() || company.billingAddress?.trim() || "";
}

export function PersonName({ id, name }: { id: number; name: string }) {
  const { t } = useTranslation();
  const { id: viewerId } = useNetwork();
  return (
    <Link
      to={getUserProfilePath(id, viewerId)}
      className="font-semibold text-foreground transition-colors hover:text-primary hover:underline"
    >
      {name || t("network.member", { id })}
    </Link>
  );
}

export function Face({
  url,
  userId,
  name,
  size = "md",
}: {
  url?: string;
  userId?: number;
  name?: string;
  size?: "sm" | "md" | "lg";
}) {
  const { t } = useTranslation();
  const { id: viewerId } = useNetwork();
  const boxClass = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-14 w-14" : "h-11 w-11";
  const iconSize = size === "sm" ? 16 : size === "lg" ? 26 : 20;
  const avatar = (
    <span
      className={`flex ${boxClass} shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary`}
    >
      {isSafeImageUrl(url) ? (
        <img className="h-full w-full object-cover" src={url} alt="" />
      ) : (
        <UserRound size={iconSize} aria-hidden="true" />
      )}
    </span>
  );
  if (!userId) return avatar;
  return (
    <Link
      to={getUserProfilePath(userId, viewerId)}
      aria-label={name || t("network.member", { id: userId })}
      className="shrink-0 rounded-full transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {avatar}
    </Link>
  );
}

function ActionIconTooltip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipPortal>
        <TooltipContent side="top" className="px-2.5 py-1 text-xs font-medium">
          {label}
        </TooltipContent>
      </TooltipPortal>
    </Tooltip>
  );
}

export function PersonActions({
  person,
  fullWidth = false,
  iconOnly = !fullWidth,
  onBlocked,
}: {
  person: Person;
  fullWidth?: boolean;
  iconOnly?: boolean;
  onBlocked?: () => void;
}) {
  const { api } = useNetwork();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const action = useNetworkAction();
  const widthClass = fullWidth ? "w-full" : "";

  if (person.relation === "SELF") {
    return (
      <Button asChild variant="outline" className={widthClass}>
        <Link to="/profile">{t("nav.profile")}</Link>
      </Button>
    );
  }

  const change = (next: "invite" | "accept" | "remove") =>
    action.mutate(() => api.connect(person.id, next));

  const whiteBlackBlueHover =
    "border-slate-300 bg-white text-foreground hover:border-primary hover:bg-primary hover:text-white";
  const iconBtnBase = "h-8 w-8 rounded-full";

  return (
    <div
      className={cn(
        "relative z-10",
        fullWidth
          ? "flex w-full flex-col gap-2 pt-1"
          : iconOnly
            ? "flex flex-wrap items-center justify-center gap-1.5"
            : "flex flex-wrap gap-2 pt-1",
      )}
    >
      {person.relation === "NONE" &&
        (iconOnly ? (
          <ActionIconTooltip label={t("network.invite")}>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("network.invite")}
              disabled={action.isPending}
              className={cn(iconBtnBase, whiteBlackBlueHover)}
              onClick={() => change("invite")}
            >
              <UserPlus size={15} aria-hidden="true" />
            </Button>
          </ActionIconTooltip>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={action.isPending}
            className={cn("gap-1.5", whiteBlackBlueHover, widthClass)}
            onClick={() => change("invite")}
          >
            <UserPlus size={16} aria-hidden="true" />
            <span>{t("network.invite")}</span>
          </Button>
        ))}

      {person.relation === "INCOMING" && (
        <>
          {iconOnly ? (
            <>
              <ActionIconTooltip label={t("network.accept")}>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={t("network.accept")}
                  disabled={action.isPending}
                  className={cn(iconBtnBase, whiteBlackBlueHover)}
                  onClick={() => change("accept")}
                >
                  <Check size={15} aria-hidden="true" />
                </Button>
              </ActionIconTooltip>
              <ActionIconTooltip label={t("network.decline")}>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={t("network.decline")}
                  disabled={action.isPending}
                  className={cn(
                    iconBtnBase,
                    "border-slate-300 bg-white text-slate-700 hover:border-accent hover:bg-accent hover:text-accent-foreground",
                  )}
                  onClick={() => change("remove")}
                >
                  <X size={15} aria-hidden="true" />
                </Button>
              </ActionIconTooltip>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={action.isPending}
                className={cn("gap-1.5", whiteBlackBlueHover, widthClass)}
                onClick={() => change("accept")}
              >
                <Check size={16} aria-hidden="true" />
                <span>{t("network.accept")}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={action.isPending}
                className={`gap-1.5 hover:border-accent hover:bg-accent hover:text-accent-foreground ${widthClass}`.trim()}
                onClick={() => change("remove")}
              >
                <X size={16} aria-hidden="true" />
                <span>{t("network.decline")}</span>
              </Button>
            </>
          )}
        </>
      )}

      {person.relation === "OUTGOING" &&
        (iconOnly ? (
          <ActionIconTooltip label={t("network.withdraw")}>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("network.withdraw")}
              disabled={action.isPending}
              className={cn(iconBtnBase, "border-slate-300 bg-white text-slate-700")}
              onClick={() => change("remove")}
            >
              <Undo2 size={15} aria-hidden="true" />
            </Button>
          </ActionIconTooltip>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={action.isPending}
            className={cn("gap-1.5", widthClass)}
            onClick={() => change("remove")}
          >
            <Undo2 size={15} aria-hidden="true" />
            <span>{t("network.withdraw")}</span>
          </Button>
        ))}

      {person.relation === "CONNECTED" && (
        <>
          {iconOnly ? (
            <ActionIconTooltip label={t("network.message")}>
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label={t("network.message")}
                disabled={action.isPending}
                className={cn(iconBtnBase, whiteBlackBlueHover)}
                onClick={() =>
                  action.mutate(async () => {
                    const thread = await api.open(person.id);
                    navigate(`/messages/${thread.id}`);
                  })
                }
              >
                <MessageSquare size={15} aria-hidden="true" />
              </Button>
            </ActionIconTooltip>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={action.isPending}
              className={cn("gap-1.5", whiteBlackBlueHover, widthClass)}
              onClick={() =>
                action.mutate(async () => {
                  const thread = await api.open(person.id);
                  navigate(`/messages/${thread.id}`);
                })
              }
            >
              <MessageSquare size={16} aria-hidden="true" />
              <span>{t("network.message")}</span>
            </Button>
          )}

          <ConfirmActionDialog
            title={t("network.confirmDisconnectTitle")}
            description={t("network.confirmDisconnect")}
            confirmLabel={t("network.disconnect")}
            triggerTooltip={iconOnly ? t("network.disconnect") : undefined}
            destructive
            busy={action.isPending}
            onConfirm={() => change("remove")}
            trigger={
              iconOnly ? (
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label={t("network.disconnect")}
                  disabled={action.isPending}
                  className={cn(
                    iconBtnBase,
                    "border-slate-300 bg-white text-slate-700 hover:border-amber-400 hover:bg-amber-400 hover:text-black",
                  )}
                >
                  <UserMinus size={15} aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={action.isPending}
                  className={`gap-1.5 hover:border-amber-400 hover:bg-amber-400 hover:text-black ${widthClass}`.trim()}
                >
                  <UserMinus size={15} aria-hidden="true" />
                  <span>{t("network.disconnect")}</span>
                </Button>
              )
            }
          />
        </>
      )}

      <ConfirmActionDialog
        title={t("network.confirmBlockTitle")}
        description={t("network.confirmBlock")}
        confirmLabel={t("network.block")}
        triggerTooltip={iconOnly ? t("network.block") : undefined}
        destructive
        busy={action.isPending}
        onConfirm={() =>
          action.mutate(async () => {
            await api.block(person.id, true);
            onBlocked?.();
          })
        }
        trigger={
          iconOnly ? (
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("network.block")}
              disabled={action.isPending}
              className={cn(
                iconBtnBase,
                "border-slate-300 bg-white text-slate-700 hover:border-destructive hover:bg-destructive hover:text-white",
              )}
            >
              <Ban size={15} aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={action.isPending}
              className={`gap-1.5 hover:border-destructive hover:bg-destructive hover:text-white ${widthClass}`.trim()}
            >
              <Ban size={15} aria-hidden="true" />
              <span>{t("network.block")}</span>
            </Button>
          )
        }
      />
    </div>
  );
}

export function ProfileAvatar({ person, large = false }: { person: Person; large?: boolean }) {
  const { t } = useTranslation();
  const membershipLabel = t(normalizeRoleName(person.role) === "RECRUITER"
    ? "nav.partnerBadgeLabel"
    : "nav.memberBadgeLabel");

  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full",
        large ? "h-36 w-36" : "h-24 w-24",
        person.isMember
          ? "bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 p-1 shadow-md ring-2 ring-white"
          : "bg-white p-1 shadow-sm",
      )}
      title={person.isMember ? membershipLabel : undefined}
    >
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-blue-50 text-primary">
        {isSafeImageUrl(person.avatarUrl) ? (
          <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <UserRound className={large ? "h-14 w-14" : "h-10 w-10"} aria-hidden="true" />
        )}
      </span>
      {person.isMember && (
        <span className="absolute -bottom-1 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-amber-500 text-white shadow-sm" role="img" aria-label={membershipLabel}>
          <Crown className="h-4 w-4" aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

export function ProfileCard({ person }: { person: Person }) {
  const { t } = useTranslation();
  const { id: viewerId } = useNetwork();
  const displayName = person.name || t("network.member", { id: person.id });
  const themeColor = person.themeColor && /^#[0-9a-fA-F]{6}$/.test(person.themeColor)
    ? person.themeColor
    : "#2563eb";

  return (
    <article className="group relative flex min-h-[300px] flex-col overflow-hidden rounded-xl border border-border bg-white text-center shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
      <Link
        to={getUserProfilePath(person.id, viewerId)}
        aria-label={displayName}
        className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none h-20 shrink-0"
        style={{ background: `linear-gradient(135deg, ${themeColor}cc, ${themeColor})` }}
      />
      <div className="pointer-events-none relative -mt-12 flex min-w-0 flex-1 flex-col items-center gap-2 px-3 pb-4">
        <ProfileAvatar person={person} />

        <div className="flex max-w-full items-center justify-center gap-1">
          <h3 className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
            {displayName}
          </h3>
        </div>

        <span
          className={cn(
            "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
            getRoleBadgeClassName(person.role),
          )}
        >
          {t(`role.${normalizeRoleName(person.role)}`, { defaultValue: person.role })}
        </span>

        {person.company && (
          <p className="inline-flex max-w-full items-center justify-center gap-1 text-xs text-muted-foreground">
            <Building2 size={12} aria-hidden="true" className="shrink-0 text-primary" />
            <span className="truncate">{person.company}</span>
          </p>
        )}
      </div>

      <div className="mx-4 border-t border-border/60 py-3">
        <PersonActions person={person} iconOnly />
      </div>
    </article>
  );
}

export function CompanyNetworkCard({ company }: { company: CompanyProfile }) {
  const { t } = useTranslation();
  const displayName = company.companyDisplayName || company.companyFullName;
  const hqAddress = getHeadquartersAddress(company);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-white shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
      <Link
        to={`/companies/${company.id}`}
        aria-label={displayName}
        className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      />

      <div className="pointer-events-none h-24 shrink-0 bg-slate-100">
        {isSafeImageUrl(company.coverUrl) && (
          <img src={company.coverUrl} alt="" className="h-full w-full object-cover" />
        )}
      </div>
      <div className="pointer-events-none relative space-y-3 p-5">
        <div className="flex items-start gap-3">
          <span className="-mt-10">
            <CompanyLogo url={company.logoUrl} isPartner={company.partnerActive} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold text-foreground transition-colors group-hover:text-primary">
              {displayName}
            </h3>
            {company.companyFullName && company.companyFullName !== displayName && (
              <p className="truncate text-xs text-muted-foreground">{company.companyFullName}</p>
            )}
            {hqAddress && (
              <p className="mt-1.5 flex items-start gap-1 text-xs text-muted-foreground">
                <MapPin size={13} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <span className="line-clamp-2">{hqAddress}</span>
              </p>
            )}
          </div>
        </div>

        {company.companyIntro && (
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {company.companyIntro}
          </p>
        )}
      </div>
    </article>
  );
}

const PEOPLE_FILTERS = ["all", "incoming", "outgoing", "connected", "blocked"] as const;
type PeopleFilter = (typeof PEOPLE_FILTERS)[number];
type DirectoryTab = PeopleFilter | "companies";

export function People() {
  const { t } = useTranslation();
  const { api, id } = useNetwork();
  const [params, setParams] = useSearchParams();
  const rawTab = params.get("tab");
  const rawFilter = params.get("filter") || "all";

  const activeTab: DirectoryTab =
    rawTab === "companies"
      ? "companies"
      : (PEOPLE_FILTERS as readonly string[]).includes(rawFilter)
        ? (rawFilter as PeopleFilter)
        : "all";

  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  useEffect(() => {
    const timeout = window.setTimeout(() => setTerm(search.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, term, companySearch]);

  const selectTab = (next: DirectoryTab) => {
    if (next === "companies") {
      setParams({ tab: "companies" });
    } else if (next === "all") {
      setParams({});
    } else {
      setParams({ filter: next });
    }
  };

  const countsQuery = useQuery<ProfileCounts>({
    queryKey: ["network", id, "profile-counts"],
    queryFn: api.profileCounts,
    enabled: id > 0,
  });

  const companiesQuery = useQuery<CompanyProfile[]>({
    queryKey: ["companies", "approved"],
    queryFn: () => companyApi.listCompanies(),
    enabled: id > 0,
  });

  const pages = useQuery({
    queryKey: ["network", id, "people-page", activeTab, term, page, pageSize],
    queryFn: () => api.peoplePage(activeTab, term, page, pageSize),
    enabled: activeTab !== "companies" && activeTab !== "blocked",
  });

  const blocks = useQuery({
    queryKey: ["network", id, "blocks"],
    queryFn: api.blocks,
    enabled: activeTab === "blocked",
  });

  const action = useNetworkAction();
  const people = pages.data?.items || [];
  const counts = countsQuery.data;

  const filteredCompanies = useMemo(() => {
    const list = companiesQuery.data || [];
    const q = companySearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) =>
      [c.companyDisplayName, c.companyFullName, c.companyIntro, c.billingAddress, c.addresses]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [companiesQuery.data, companySearch]);

  const filteredBlocks = useMemo(() => {
    const query = term.toLowerCase();
    return (blocks.data || []).filter((person) => person.name.toLowerCase().includes(query));
  }, [blocks.data, term]);

  const usesLocalPages = activeTab === "companies" || activeTab === "blocked";
  const companyPage = paginateItems(filteredCompanies, page, pageSize);
  const blockedPage = paginateItems(filteredBlocks, page, pageSize);
  const localPage = activeTab === "companies" ? companyPage : blockedPage;
  const displayedPage = usesLocalPages ? localPage.page : (pages.data?.page ?? 1);
  const totalPages = usesLocalPages ? localPage.totalPages : (pages.data?.totalPages ?? 1);

  const formatTabLabel = (label: string, count?: number) =>
    count !== undefined ? `${label} (${count})` : label;

  const tabItems: Array<{ key: DirectoryTab; label: string; Icon: LucideIcon }> = [
    {
      key: "all",
      label: formatTabLabel(t("network.filters.all"), counts?.all),
      Icon: UsersRound,
    },
    {
      key: "companies",
      label: formatTabLabel(t("network.companies"), companiesQuery.data?.length),
      Icon: Building2,
    },
    {
      key: "incoming",
      label: formatTabLabel(t("network.filters.incoming"), counts?.incoming),
      Icon: UserPlus,
    },
    {
      key: "outgoing",
      label: formatTabLabel(t("network.filters.outgoing"), counts?.outgoing),
      Icon: Send,
    },
    {
      key: "connected",
      label: formatTabLabel(t("network.filters.connected"), counts?.connected),
      Icon: UserRoundCheck,
    },
    {
      key: "blocked",
      label: formatTabLabel(t("network.filters.blocked"), counts?.blocked),
      Icon: Ban,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="mx-auto w-fit max-w-full space-y-3 rounded-xl border border-border bg-white p-4 shadow-sm sm:p-5">
        {activeTab === "companies" ? (
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              className="pl-9"
              aria-label={t("network.searchCompanies")}
              placeholder={t("network.searchCompanies")}
              value={companySearch}
              maxLength={120}
              onChange={(e) => setCompanySearch(e.target.value)}
            />
          </div>
        ) : (
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              className="pl-9"
              aria-label={t("network.search")}
              placeholder={t("network.search")}
              value={search}
              maxLength={120}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={t("network.people")}>
          {tabItems.map(({ key, label, Icon }) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={activeTab === key ? "default" : "outline"}
              className="group w-auto gap-1.5 px-3.5"
              aria-pressed={activeTab === key}
              onClick={() => selectTab(key)}
            >
              <Icon size={15} className={activeTab === key ? "text-white" : "text-primary group-hover:text-white"} aria-hidden="true" />
              <span>{label}</span>
            </Button>
          ))}
        </div>
      </div>

      {activeTab === "companies" ? (
        companiesQuery.isLoading ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
            {t("network.loading")}
          </p>
        ) : companiesQuery.isError ? (
          <Notice />
        ) : !filteredCompanies.length ? (
          <Notice empty />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {companyPage.items.map((company) => (
              <CompanyNetworkCard key={company.id} company={company} />
            ))}
          </div>
        )
      ) : activeTab === "blocked" ? (
        blocks.isLoading ? (
          <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
            {t("network.loading")}
          </p>
        ) : blocks.isError ? (
          <Notice />
        ) : filteredBlocks.length ? (
          <div className="space-y-3">
            {blockedPage.items.map((p) => (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-4 shadow-sm"
                key={p.id}
              >
                <span className="font-medium text-foreground">
                  {p.name || t("network.member", { id: p.id })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-auto px-4"
                  disabled={action.isPending}
                  onClick={() => action.mutate(() => api.block(p.id, false))}
                >
                  {t("network.unblock")}
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <Notice empty />
        )
      ) : (
        <>
          {pages.isLoading ? (
            <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
              {t("network.loading")}
            </p>
          ) : pages.isError ? (
            <Notice />
          ) : (
            !people.length && <Notice empty />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {people.map((p) => (
              <ProfileCard key={p.id} person={p} />
            ))}
          </div>
        </>
      )}
      {(usesLocalPages ? !(activeTab === "companies" ? companiesQuery.isLoading || companiesQuery.isError : blocks.isLoading || blocks.isError) : !pages.isLoading && !pages.isError) && (
        <PaginationControls
          page={displayedPage}
          totalPages={totalPages}
          onPageChange={setPage}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
        />
      )}
    </div>
  );
}
