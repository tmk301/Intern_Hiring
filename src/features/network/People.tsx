import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Ban,
  Building2,
  Check,
  ExternalLink,
  MessageSquare,
  Search,
  UserMinus,
  UserPlus,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { companyApi, type CompanyProfile } from "@/api/company";
import { formatCompanySize } from "@/lib/formatters";
import { isSafeImageUrl } from "@/lib/urlSafety";
import type { Person } from "@/api/network";
import { useNetwork, useNetworkAction, useNetworkPages } from "./hooks";
import { ConfirmActionDialog, More, Notice } from "./NetworkLayout";

function getUserProfilePath(targetId: number, viewerId?: number) {
  return targetId === viewerId ? "/profile" : `/users/${targetId}`;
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
  size?: "sm" | "md";
}) {
  const { t } = useTranslation();
  const { id: viewerId } = useNetwork();
  const boxClass = size === "sm" ? "h-8 w-8" : "h-11 w-11";
  const iconSize = size === "sm" ? 16 : 20;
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

export function PersonActions({
  person,
  fullWidth = false,
  onBlocked,
}: {
  person: Person;
  fullWidth?: boolean;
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

  return (
    <div className={fullWidth ? "flex w-full flex-col gap-2 pt-1" : "flex flex-wrap gap-2 pt-1"}>
      {person.relation === "NONE" && (
        <Button
          disabled={action.isPending}
          className={`gap-1.5 ${widthClass}`.trim()}
          onClick={() => change("invite")}
        >
          <UserPlus size={16} aria-hidden="true" />
          <span>{t("network.invite")}</span>
        </Button>
      )}
      {person.relation === "INCOMING" && (
        <>
          <Button
            disabled={action.isPending}
            className={`gap-1.5 ${widthClass}`.trim()}
            onClick={() => change("accept")}
          >
            <Check size={16} aria-hidden="true" />
            <span>{t("network.accept")}</span>
          </Button>
          <Button
            variant="outline"
            disabled={action.isPending}
            className={`gap-1.5 hover:border-accent hover:bg-accent hover:text-white ${widthClass}`.trim()}
            onClick={() => change("remove")}
          >
            <X size={16} aria-hidden="true" />
            <span>{t("network.decline")}</span>
          </Button>
        </>
      )}
      {person.relation === "OUTGOING" && (
        <Button
          variant="outline"
          disabled={action.isPending}
          className={widthClass}
          onClick={() => change("remove")}
        >
          {t("network.withdraw")}
        </Button>
      )}
      {person.relation === "CONNECTED" && (
        <>
          <Button
            disabled={action.isPending}
            className={`gap-1.5 ${widthClass}`.trim()}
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
          <ConfirmActionDialog
            title={t("network.confirmDisconnectTitle")}
            description={t("network.confirmDisconnect")}
            confirmLabel={t("network.disconnect")}
            destructive
            busy={action.isPending}
            onConfirm={() => change("remove")}
            trigger={
              <Button
                variant="outline"
                disabled={action.isPending}
                className={`gap-1.5 ${widthClass}`.trim()}
              >
                <UserMinus size={15} aria-hidden="true" />
                <span>{t("network.disconnect")}</span>
              </Button>
            }
          />
        </>
      )}
      <ConfirmActionDialog
        title={t("network.confirmBlockTitle")}
        description={t("network.confirmBlock")}
        confirmLabel={t("network.block")}
        destructive
        busy={action.isPending}
        onConfirm={() =>
          action.mutate(async () => {
            await api.block(person.id, true);
            onBlocked?.();
          })
        }
        trigger={
          <Button
            variant="outline"
            disabled={action.isPending}
            className={`gap-1.5 hover:border-destructive hover:bg-destructive hover:text-white ${widthClass}`.trim()}
          >
            <Ban size={15} aria-hidden="true" />
            <span>{t("network.block")}</span>
          </Button>
        }
      />
    </div>
  );
}

export function ProfileCard({ person, actions = true }: { person: Person; actions?: boolean }) {
  const { t } = useTranslation();
  return (
    <article className="space-y-4 rounded-xl border border-border bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3">
        <Face url={person.avatarUrl} userId={person.id} name={person.name} />
        <div className="min-w-0 flex-1 break-words">
          <PersonName id={person.id} name={person.name} />
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary" className="font-medium">
              {t(`role.${person.role}`)}
            </Badge>
            {person.company && (
              <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                <Building2 size={13} aria-hidden="true" className="text-primary" />
                <span>{person.company}</span>
              </span>
            )}
          </div>
          {person.headline && (
            <p className="mt-2 text-sm font-medium text-foreground">{person.headline}</p>
          )}
        </div>
      </div>
      {person.bio && (
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
          {person.bio}
        </p>
      )}
      {actions && <PersonActions person={person} />}
    </article>
  );
}

export function CompanyNetworkCard({ company }: { company: CompanyProfile }) {
  const { t } = useTranslation();
  const displayName = company.companyDisplayName || company.companyFullName;

  return (
    <article className="flex flex-col justify-between space-y-4 rounded-xl border border-border bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1">
            {isSafeImageUrl(company.logoUrl) ? (
              <img className="h-full w-full object-contain" src={company.logoUrl} alt="" />
            ) : (
              <Building2 size={22} aria-hidden="true" className="text-primary" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <Link
              to={`/companies/${company.id}`}
              className="block truncate font-semibold text-foreground hover:text-primary hover:underline"
            >
              {displayName}
            </Link>
            {company.companyFullName && company.companyFullName !== displayName && (
              <p className="truncate text-xs text-muted-foreground">{company.companyFullName}</p>
            )}
            {company.companySize && (
              <Badge variant="secondary" className="mt-1.5 text-xs font-medium">
                {formatCompanySize(company.companySize, t)}
              </Badge>
            )}
          </div>
        </div>
        {company.companyIntro && (
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {company.companyIntro}
          </p>
        )}
      </div>

      <div className="pt-1">
        <Button asChild variant="outline" size="sm" className="gap-1.5">
          <Link to={`/companies/${company.id}`}>
            <span>{t("network.viewCompany")}</span>
            <ExternalLink size={14} aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </article>
  );
}

const AVAILABLE_FILTERS = ["all", "incoming", "outgoing", "connected", "blocked"] as const;
type PeopleFilter = (typeof AVAILABLE_FILTERS)[number];

export function People() {
  const { t } = useTranslation();
  const { api, id } = useNetwork();
  const [params, setParams] = useSearchParams();
  const section = params.get("tab") === "companies" ? "companies" : "people";
  const rawFilter = params.get("filter") || "all";
  const filter: PeopleFilter = (AVAILABLE_FILTERS as readonly string[]).includes(rawFilter)
    ? (rawFilter as PeopleFilter)
    : "all";
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [companySearch, setCompanySearch] = useState("");

  const setFilter = (next: PeopleFilter) => {
    setParams(next === "all" ? {} : { filter: next });
  };

  const pages = useNetworkPages(
    ["people", filter, term],
    (before) => api.people(filter, term, before),
    section === "people" && filter !== "blocked",
  );
  const blocks = useQuery({
    queryKey: ["network", id, "blocks"],
    queryFn: api.blocks,
    enabled: section === "people" && filter === "blocked",
  });
  const companiesQuery = useQuery<CompanyProfile[]>({
    queryKey: ["companies", "approved"],
    queryFn: () => companyApi.listCompanies(),
    enabled: section === "companies",
  });
  const action = useNetworkAction();
  const people = pages.data?.pages.flat() || [];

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

  const setSection = (next: "people" | "companies") => {
    setParams(next === "companies" ? { tab: "companies" } : {});
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={section === "people" ? "default" : "outline"}
          className="gap-1.5"
          aria-pressed={section === "people"}
          onClick={() => setSection("people")}
        >
          <UsersRound size={15} aria-hidden="true" />
          <span>{t("network.people")}</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant={section === "companies" ? "default" : "outline"}
          className="gap-1.5"
          aria-pressed={section === "companies"}
          onClick={() => setSection("companies")}
        >
          <Building2 size={15} aria-hidden="true" />
          <span>{t("network.companies")}</span>
        </Button>
      </div>

      {section === "companies" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-5">
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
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
          </div>

          {companiesQuery.isLoading ? (
            <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
              {t("network.loading")}
            </p>
          ) : companiesQuery.isError ? (
            <Notice />
          ) : !filteredCompanies.length ? (
            <Notice empty />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredCompanies.map((company) => (
                <CompanyNetworkCard key={company.id} company={company} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-3 rounded-xl border border-border bg-white p-4 shadow-sm sm:p-5">
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                setTerm(search.trim());
              }}
            >
              <div className="relative flex-1">
                <Search
                  size={16}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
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
              <Button type="submit" variant="outline" className="gap-1.5 sm:w-auto">
                <Search size={16} aria-hidden="true" />
                <span>{t("network.search")}</span>
              </Button>
            </form>

            <div className="flex flex-wrap gap-2" role="group" aria-label={t("network.people")}>
              {AVAILABLE_FILTERS.map((f) => (
                <Button
                  key={f}
                  type="button"
                  size="sm"
                  variant={filter === f ? "default" : "outline"}
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                >
                  {t(`network.filters.${f}`)}
                </Button>
              ))}
            </div>
          </div>

          {filter === "blocked" ? (
            blocks.isLoading ? (
              <p role="status" className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground">
                {t("network.loading")}
              </p>
            ) : blocks.isError ? (
              <Notice />
            ) : blocks.data?.length ? (
              <div className="space-y-3">
                {blocks.data.map((p) => (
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
              <div className="grid gap-4 md:grid-cols-2">
                {people.map((p) => (
                  <ProfileCard key={p.id} person={p} />
                ))}
              </div>
              <More
                show={pages.hasNextPage}
                busy={pages.isFetchingNextPage}
                onClick={() => void pages.fetchNextPage()}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
