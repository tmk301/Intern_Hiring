import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  BriefcaseBusiness,
  Building2,
  FileText,
  MapPin,
  Search,
  UsersRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyStateIcon, EmptyStateMessage } from "@/components/ui/empty-state-icon";
import { companyApi, type CompanyProfile } from "@/api/company";
import { jobApi, type PublicJobPost } from "@/api/jobs";
import { useAuth } from "@/context/AuthContext";
import { useNetwork, useNetworkPages } from "@/features/network/hooks";
import { FeedCard } from "@/features/network/Feed";
import { CompanyNetworkCard, ProfileCard } from "@/features/network/People";
import { More } from "@/features/network/NetworkLayout";

type SearchTab = "all" | "posts" | "people" | "jobs" | "companies";

const ALL_PREVIEW_LIMIT = 4;

export default function SearchPage() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const { api, enabled: networkEnabled } = useNetwork();
  const [params, setParams] = useSearchParams();

  const canSearchSocial = isAuthenticated && networkEnabled;
  const query = (params.get("q") || "").trim();
  const rawTab = (params.get("tab") || "all") as SearchTab;
  const allowedTabs: SearchTab[] = canSearchSocial
    ? ["all", "posts", "people", "jobs", "companies"]
    : ["all", "jobs", "companies"];
  const tab: SearchTab = allowedTabs.includes(rawTab) ? rawTab : "all";

  const [input, setInput] = useState(query);
  useEffect(() => {
    setInput(query);
  }, [query]);

  const postsQuery = useNetworkPages(
    ["search-posts", query],
    (before) => api.posts("discover", before, query),
    canSearchSocial && query.length > 0 && (tab === "all" || tab === "posts"),
  );

  const peopleQuery = useNetworkPages(
    ["search-people", query],
    (before) => api.people("all", query, before),
    canSearchSocial && query.length > 0 && (tab === "all" || tab === "people"),
  );

  const jobsQuery = useQuery<PublicJobPost[]>({
    queryKey: ["jobs", "public-all"],
    queryFn: () => jobApi.listJobs(0, 100),
    enabled: query.length > 0 && (tab === "all" || tab === "jobs"),
  });

  const companiesQuery = useQuery<CompanyProfile[]>({
    queryKey: ["companies", "approved"],
    queryFn: () => companyApi.listCompanies(),
    enabled: query.length > 0 && (tab === "all" || tab === "companies"),
  });

  const posts = postsQuery.data?.pages.flat() || [];
  const people = peopleQuery.data?.pages.flat() || [];

  const matchedJobs = useMemo(() => {
    if (!query) return [];
    const q = query.toLowerCase();
    return (jobsQuery.data || []).filter((job) =>
      [job.title, job.company, job.employerName, job.location, job.type, job.mode, job.description]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [jobsQuery.data, query]);

  const matchedCompanies = useMemo(() => {
    if (!query) return [];
    const q = query.toLowerCase();
    return (companiesQuery.data || []).filter((c) =>
      [c.companyDisplayName, c.companyFullName, c.companyIntro, c.billingAddress, c.addresses]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [companiesQuery.data, query]);

  const setSearch = (nextQ: string, nextTab: SearchTab = tab) => {
    const trimmed = nextQ.trim();
    const next: Record<string, string> = {};
    if (trimmed) next.q = trimmed;
    if (nextTab !== "all") next.tab = nextTab;
    setParams(next);
  };

  const renderJobCard = (job: PublicJobPost) => (
    <article
      key={job.id}
      className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="space-y-1.5">
        <Link
          to={`/jobs/${job.id}`}
          className="text-base font-semibold text-foreground hover:text-primary hover:underline"
        >
          {job.title}
        </Link>
        <p className="text-sm font-medium text-muted-foreground">
          {job.company || job.employerName || "-"}
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
          {job.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin size={13} aria-hidden="true" />
              <span>{job.location}</span>
            </span>
          )}
          {job.type && <Badge variant="secondary">{job.type}</Badge>}
          {job.mode && <Badge variant="outline">{job.mode}</Badge>}
        </div>
      </div>
      <div>
        <Button asChild size="sm" variant="outline">
          <Link to={`/jobs/${job.id}`}>{t("common.details")}</Link>
        </Button>
      </div>
    </article>
  );

  const hasAnyResults =
    posts.length > 0 || people.length > 0 || matchedJobs.length > 0 || matchedCompanies.length > 0;
  const anyLoading =
    (canSearchSocial && (postsQuery.isLoading || peopleQuery.isLoading)) ||
    jobsQuery.isLoading ||
    companiesQuery.isLoading;

  return (
    <main className="min-h-[75vh] bg-secondary/70 text-foreground">
      <header className="border-b border-border bg-white">
        <div className="container mx-auto max-w-5xl space-y-4 px-4 py-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Search className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t("search.title")}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(canSearchSocial ? "search.subtitleAuth" : "search.subtitleGuest")}
              </p>
            </div>
          </div>

          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(input, tab);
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
                aria-label={t("search.title")}
                placeholder={t(canSearchSocial ? "nav.searchPlaceholderAuth" : "nav.searchPlaceholderGuest")}
                value={input}
                maxLength={120}
                onChange={(e) => setInput(e.target.value)}
              />
            </div>
            <Button type="submit" className="gap-1.5 sm:w-auto">
              <Search size={16} aria-hidden="true" />
              <span>{t("search.submit")}</span>
            </Button>
          </form>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label={t("search.title")}>
            {allowedTabs.map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant={tab === item ? "default" : "outline"}
                role="tab"
                aria-selected={tab === item}
                onClick={() => setSearch(query, item)}
              >
                {t(`search.tabs.${item}`)}
              </Button>
            ))}
          </div>
        </div>
      </header>

      <div className="container mx-auto max-w-5xl space-y-6 px-4 py-6 sm:py-8">
        {!isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-white p-4 text-sm shadow-sm">
            <p className="text-foreground">{t("search.loginHint")}</p>
            <Button asChild size="sm">
              <Link to="/login">{t("nav.login")}</Link>
            </Button>
          </div>
        )}

        {!query ? (
          <div role="status" className="rounded-xl border border-border bg-white p-10 text-center shadow-sm">
            <Search className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">{t("search.prompt")}</p>
          </div>
        ) : (
          <>
            {tab === "all" && !anyLoading && !hasAnyResults && (
              <div role="status" className="rounded-xl border border-border bg-white p-10 text-center shadow-sm">
                <EmptyStateIcon />
                <p className="text-sm text-muted-foreground">{t("search.empty", { query })}</p>
              </div>
            )}

            {(tab === "all" || tab === "jobs") && (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                    <BriefcaseBusiness size={18} aria-hidden="true" className="text-primary" />
                    <span>
                      {t("search.tabs.jobs")} ({matchedJobs.length})
                    </span>
                  </h2>
                  <div className="flex items-center gap-2">
                    {tab === "all" && matchedJobs.length > ALL_PREVIEW_LIMIT && (
                      <Button size="sm" variant="ghost" onClick={() => setSearch(query, "jobs")}>
                        {t("search.viewAll")}
                      </Button>
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/jobs?keyword=${encodeURIComponent(query)}`}>
                        {t("search.openInJobs")}
                      </Link>
                    </Button>
                  </div>
                </div>
                {jobsQuery.isLoading ? (
                  <p role="status" className="text-sm text-muted-foreground">{t("network.loading")}</p>
                ) : matchedJobs.length === 0 ? (
                  tab === "jobs" && (
                    <EmptyStateMessage className="rounded-xl border border-border bg-white p-6">
                      {t("search.empty", { query })}
                    </EmptyStateMessage>
                  )
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {(tab === "all" ? matchedJobs.slice(0, ALL_PREVIEW_LIMIT) : matchedJobs).map(renderJobCard)}
                  </div>
                )}
              </section>
            )}

            {(tab === "all" || tab === "companies") && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                    <Building2 size={18} aria-hidden="true" className="text-primary" />
                    <span>
                      {t("search.tabs.companies")} ({matchedCompanies.length})
                    </span>
                  </h2>
                  {tab === "all" && matchedCompanies.length > ALL_PREVIEW_LIMIT && (
                    <Button size="sm" variant="ghost" onClick={() => setSearch(query, "companies")}>
                      {t("search.viewAll")}
                    </Button>
                  )}
                </div>
                {companiesQuery.isLoading ? (
                  <p role="status" className="text-sm text-muted-foreground">{t("network.loading")}</p>
                ) : matchedCompanies.length === 0 ? (
                  tab === "companies" && (
                    <EmptyStateMessage className="rounded-xl border border-border bg-white p-6">
                      {t("search.empty", { query })}
                    </EmptyStateMessage>
                  )
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {(tab === "all"
                      ? matchedCompanies.slice(0, ALL_PREVIEW_LIMIT)
                      : matchedCompanies
                    ).map((company) => (
                      <CompanyNetworkCard key={company.id} company={company} />
                    ))}
                  </div>
                )}
              </section>
            )}

            {canSearchSocial && (tab === "all" || tab === "people") && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                    <UsersRound size={18} aria-hidden="true" className="text-primary" />
                    <span>
                      {t("search.tabs.people")} ({people.length})
                    </span>
                  </h2>
                  {tab === "all" && people.length > ALL_PREVIEW_LIMIT && (
                    <Button size="sm" variant="ghost" onClick={() => setSearch(query, "people")}>
                      {t("search.viewAll")}
                    </Button>
                  )}
                </div>
                {peopleQuery.isLoading ? (
                  <p role="status" className="text-sm text-muted-foreground">{t("network.loading")}</p>
                ) : people.length === 0 ? (
                  tab === "people" && (
                    <EmptyStateMessage className="rounded-xl border border-border bg-white p-6">
                      {t("search.empty", { query })}
                    </EmptyStateMessage>
                  )
                ) : (
                  <>
                    <div className="grid gap-4 md:grid-cols-2">
                      {(tab === "all" ? people.slice(0, ALL_PREVIEW_LIMIT) : people).map((person) => (
                        <ProfileCard key={person.id} person={person} />
                      ))}
                    </div>
                    {tab === "people" && (
                      <More
                        show={peopleQuery.hasNextPage}
                        busy={peopleQuery.isFetchingNextPage}
                        onClick={() => void peopleQuery.fetchNextPage()}
                      />
                    )}
                  </>
                )}
              </section>
            )}

            {canSearchSocial && (tab === "all" || tab === "posts") && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                    <FileText size={18} aria-hidden="true" className="text-primary" />
                    <span>
                      {t("search.tabs.posts")} ({posts.length})
                    </span>
                  </h2>
                  {tab === "all" && posts.length > ALL_PREVIEW_LIMIT && (
                    <Button size="sm" variant="ghost" onClick={() => setSearch(query, "posts")}>
                      {t("search.viewAll")}
                    </Button>
                  )}
                </div>
                {postsQuery.isLoading ? (
                  <p role="status" className="text-sm text-muted-foreground">{t("network.loading")}</p>
                ) : posts.length === 0 ? (
                  tab === "posts" && (
                    <EmptyStateMessage className="rounded-xl border border-border bg-white p-6">
                      {t("search.empty", { query })}
                    </EmptyStateMessage>
                  )
                ) : (
                  <div className="space-y-4">
                    {(tab === "all" ? posts.slice(0, ALL_PREVIEW_LIMIT) : posts).map((post) => (
                      <FeedCard key={post.id} post={post} />
                    ))}
                    {tab === "posts" && (
                      <More
                        show={postsQuery.hasNextPage}
                        busy={postsQuery.isFetchingNextPage}
                        onClick={() => void postsQuery.fetchNextPage()}
                      />
                    )}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
