import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { isUserMember } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { blindPassportApi, type BlindPassportOverviewResponse } from "@/api/blindPassport";
import { BlindCvComparisonView } from "./BlindCvComparisonView";
import { VivaArenaPanel } from "./VivaArenaPanel";
import { BlindGlossarySection } from "@/components/jobs/BlindGlossarySection";

export default function BlindPassportPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { token, user, refreshUser } = useAuth();

  const returnJobId = searchParams.get("returnJobId");
  const initialTab = searchParams.get("tab") === "viva" ? "viva" : "cv";

  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [overview, setOverview] = useState<BlindPassportOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    try {
      const data = await blindPassportApi.getOverview(token);
      setOverview(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("blindPassport.generateError"));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("tab", nextTab);
    setSearchParams(nextParams, { replace: true });
  };

  if (!token || !user) return null;

  return (
    <div className="min-h-screen bg-[#F5F7FA] py-8">
      <div className="container mx-auto max-w-6xl space-y-6 px-4">
        <div className="space-y-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-auto px-2.5 text-slate-600 hover:text-[#252D37]"
            onClick={() => navigate(returnJobId ? `/jobs/${encodeURIComponent(returnJobId)}` : "/profile")}
          >
            <ArrowLeft className="h-4 w-4" />
            {t("common.back")}
          </Button>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h1 className="flex items-center gap-2.5 text-2xl font-bold text-[#252D37] sm:text-3xl">
                <ShieldCheck className="h-7 w-7 text-[#2463EB]" />
                {t("blindPassport.pageTitle")}
              </h1>
              <p className="max-w-3xl text-sm text-slate-600">
                {t("blindPassport.pageSubtitle")}
              </p>
            </div>
          </div>
        </div>

        {returnJobId && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-[#0F3EA3]">
            <span>{t("blindPassport.returnJobBanner")}</span>
            <Button
              size="sm"
              onClick={() => navigate(`/jobs/${encodeURIComponent(returnJobId)}`)}
              className="w-auto bg-[#2463EB] px-4 text-white hover:bg-[#0F3EA3]"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("blindPassport.returnJobButton")}
            </Button>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#2463EB]" />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
            <TabsList className="grid h-auto w-full max-w-xl grid-cols-1 gap-1 rounded-xl border border-slate-200 bg-slate-200/70 p-1 sm:grid-cols-2">
              <TabsTrigger
                value="cv"
                className="gap-2 whitespace-normal rounded-lg px-3 py-2 text-center data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#0F3EA3] data-[state=active]:shadow-sm"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>{t("blindPassport.tabBlindCv")}</span>
              </TabsTrigger>
              <TabsTrigger
                value="viva"
                className="gap-2 whitespace-normal rounded-lg px-3 py-2 text-center data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-[#0F3EA3] data-[state=active]:shadow-sm"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{t("blindPassport.tabViva")}</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="cv">
              <BlindCvComparisonView
                token={token}
                cvList={user.cvList || []}
                activeBlindCv={overview?.activeBlindCv ?? null}
                isMember={isUserMember(user)}
                onRefreshUser={refreshUser}
                onUpdated={(nextProfile) =>
                  setOverview((prev) => ({
                    activeBlindCv: nextProfile,
                    workProofs: prev?.workProofs ?? [],
                  }))
                }
              />
            </TabsContent>

            <TabsContent value="viva">
              <VivaArenaPanel
                token={token}
                proofs={overview?.workProofs ?? []}
                onRefreshOverview={loadOverview}
                returnJobId={returnJobId}
                onReturnToJob={
                  returnJobId
                    ? () => navigate(`/jobs/${encodeURIComponent(returnJobId)}`)
                    : undefined
                }
              />
            </TabsContent>
          </Tabs>
        )}

        <BlindGlossarySection />
      </div>
    </div>
  );
}
