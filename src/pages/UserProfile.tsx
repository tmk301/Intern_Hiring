import { BackButton } from "@/components/ui/back-button";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Building2, FileText, Shield } from "lucide-react";
import { companyApi, type CompanyProfile } from "@/api/company";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { FeedCard } from "@/features/network/Feed";
import { useNetwork, useNetworkPages } from "@/features/network/hooks";
import { More, Notice } from "@/features/network/NetworkLayout";
import { CompanyNetworkCard, PersonActions, ProfileAvatar } from "@/features/network/People";
import { getRoleBadgeClassName, normalizeRoleName } from "@/lib/dashboardStyles";
import { cn } from "@/lib/utils";

const SAFE_HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export default function UserProfile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { userId } = useParams();
  const { user: authUser } = useAuth();
  const { api, id: viewerId, enabled: networkEnabled } = useNetwork();

  const memberId = Number(userId);
  const validId = Number.isSafeInteger(memberId) && memberId > 0;
  const isSelf = validId && (memberId === Number(authUser?.id) || memberId === viewerId);

  const profileQuery = useQuery({
    queryKey: ["network", viewerId, "profile", memberId],
    queryFn: () => api.profile(memberId),
    enabled: networkEnabled && validId && !isSelf,
  });

  const person = profileQuery.data;

  const companyQuery = useQuery<CompanyProfile>({
    queryKey: ["companies", "recruiter", memberId],
    queryFn: () => companyApi.getCompanyProfileByRecruiter(memberId),
    enabled: Boolean(person && person.role === "RECRUITER"),
    retry: false,
  });

  const postsQuery = useNetworkPages(
    ["user-posts", memberId],
    (before) => api.posts("discover", before, undefined, memberId),
    Boolean(person && person.relation !== "SELF"),
  );

  if (isSelf || person?.relation === "SELF") {
    return <Navigate to="/profile" replace />;
  }

  const posts = postsQuery.data?.pages.flat() || [];
  const safeThemeColor =
    person?.themeColor && SAFE_HEX_COLOR.test(person.themeColor) ? person.themeColor : "#2563eb";
  const displayName = person?.name || (validId ? t("network.member", { id: memberId }) : "");
  const companyLinkId = companyQuery.data?.id ?? person?.companyId;

  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-secondary/70 text-foreground">
      <div className="container mx-auto max-w-5xl space-y-5 px-4 py-6">
        <BackButton onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/network"))} label={t("common.back")} />

        {!validId || profileQuery.isError ? (
          <Notice />
        ) : profileQuery.isLoading || !person ? (
          <p
            role="status"
            className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm"
          >
            {t("network.loading")}
          </p>
        ) : (
          <div className="grid items-start gap-6 md:grid-cols-[320px_minmax(0,1fr)]">
            <aside className="md:sticky md:top-20">
              <Card className="overflow-hidden border-border shadow-sm">
                <div
                  className="h-28"
                  style={{
                    background: `linear-gradient(135deg, ${safeThemeColor}cc, ${safeThemeColor})`,
                  }}
                />
                <CardContent className="relative flex flex-col items-center px-5 pb-6">
                  <div className="-mt-16 mb-3">
                    <ProfileAvatar person={person} large />
                  </div>

                  <h1 className="flex flex-wrap items-center justify-center gap-1.5 text-center text-xl font-bold text-foreground">
                    <span>{displayName}</span>
                  </h1>

                  <div
                    className={cn(
                      "mt-2.5 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold",
                      getRoleBadgeClassName(person.role),
                    )}
                  >
                    <Shield className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {t(`role.${normalizeRoleName(person.role)}`, { defaultValue: person.role })}
                    </span>
                  </div>

                  {person.company &&
                    (companyLinkId ? (
                      <Link
                        to={`/companies/${companyLinkId}`}
                        className="mt-2.5 inline-flex items-center gap-1.5 text-center text-sm font-medium text-primary hover:underline"
                      >
                        <Building2 size={15} aria-hidden="true" className="shrink-0" />
                        <span>{person.company}</span>
                      </Link>
                    ) : (
                      <p className="mt-2.5 inline-flex items-center gap-1.5 text-center text-sm font-medium text-foreground/80">
                        <Building2 size={15} aria-hidden="true" className="shrink-0 text-primary" />
                        <span>{person.company}</span>
                      </p>
                    ))}

                  <div className="mt-5 w-full border-t border-border pt-4">
                    <PersonActions
                      person={person}
                      iconOnly
                      onBlocked={() => navigate("/network", { replace: true })}
                    />
                  </div>
                </CardContent>
              </Card>
            </aside>

            <div className="min-w-0 space-y-6">
              {person.role === "RECRUITER" && companyQuery.data && (
                <section className="space-y-3">
                  <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                    <Building2 size={18} className="text-primary" aria-hidden="true" />
                    <span>{t("profile.companyProfileTitle")}</span>
                  </h2>
                  <CompanyNetworkCard company={companyQuery.data} />
                </section>
              )}

              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
                  <FileText size={18} className="text-primary" aria-hidden="true" />
                  <span>{t("network.memberPostsTitle")}</span>
                </h2>

                {postsQuery.isLoading ? (
                  <p
                    role="status"
                    className="rounded-xl border border-border bg-white p-6 text-sm text-muted-foreground shadow-sm"
                  >
                    {t("network.loading")}
                  </p>
                ) : postsQuery.isError ? (
                  <Notice />
                ) : posts.length === 0 ? (
                  <p
                    role="status"
                    className="rounded-xl border border-border bg-white p-8 text-center text-sm text-muted-foreground shadow-sm"
                  >
                    {t("network.memberPostsEmpty")}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {posts.map((post) => (
                      <FeedCard key={post.id} post={post} />
                    ))}
                    <More
                      show={postsQuery.hasNextPage}
                      busy={postsQuery.isFetchingNextPage}
                      onClick={() => void postsQuery.fetchNextPage()}
                    />
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
