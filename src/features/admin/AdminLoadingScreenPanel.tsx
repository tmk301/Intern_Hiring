import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { CollapsibleCardHeader } from "@/components/ui/collapsible-card-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultLoadingScreenConfig,
  saveManagedSiteConfig,
  type LoadingScreenConfig,
  type ManagedSiteConfig,
} from "@/lib/siteConfig";
import { getErrorMessage } from "@/lib/formatters";

type AdminLoadingScreenPanelProps = {
  token: string | null;
  managedConfig: ManagedSiteConfig;
  onConfigSaved: (config: ManagedSiteConfig) => void;
};

export const AdminLoadingScreenPanel: React.FC<AdminLoadingScreenPanelProps> = ({
  token,
  managedConfig,
  onConfigSaved,
}) => {
  const { t } = useTranslation();
  const [panelOpen, setPanelOpen] = React.useState(true);
  const [loadingScreen, setLoadingScreen] = useState<LoadingScreenConfig>(
    managedConfig.loadingScreen,
  );
  const [savingLoadingScreen, setSavingLoadingScreen] = useState(false);

  useEffect(() => {
    setLoadingScreen(managedConfig.loadingScreen);
  }, [managedConfig.loadingScreen]);

  const updateLoadingScreen = <K extends keyof LoadingScreenConfig>(
    key: K,
    value: LoadingScreenConfig[K],
  ) => {
    setLoadingScreen((current) => ({ ...current, [key]: value }));
  };

  const handleSave = async () => {
    if (!token) return;
    setSavingLoadingScreen(true);
    try {
      const nextConfig: ManagedSiteConfig = {
        ...managedConfig,
        loadingScreen: {
          ...loadingScreen,
          title: loadingScreen.title.trim() || defaultLoadingScreenConfig.title,
          message: loadingScreen.message.trim(),
          overlayMinimumMs: Math.max(
            150,
            Math.min(
              2000,
              Number(loadingScreen.overlayMinimumMs) ||
                defaultLoadingScreenConfig.overlayMinimumMs,
            ),
          ),
        },
      };
      const savedConfig = await saveManagedSiteConfig(nextConfig, token);
      onConfigSaved(savedConfig);
      setLoadingScreen(savedConfig.loadingScreen);
      toast.success(t("admin.loadingScreen.saveSuccess"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.loadingScreen.saveError")));
    } finally {
      setSavingLoadingScreen(false);
    }
  };

  return (
    <Card>
      <CollapsibleCardHeader open={panelOpen} onToggle={() => setPanelOpen((current) => !current)}><CardTitle>{t("admin.loadingScreen.title")}</CardTitle></CollapsibleCardHeader>
      <div hidden={!panelOpen}><CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="loading-title">{t("admin.loadingScreen.heading")}</Label>
            <Input
              id="loading-title"
              value={loadingScreen.title}
              onChange={(event) => updateLoadingScreen("title", event.target.value)}
              placeholder={defaultLoadingScreenConfig.title}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loading-logo">{t("admin.loadingScreen.logoUrl")}</Label>
            <Input
              id="loading-logo"
              value={loadingScreen.logoUrl}
              onChange={(event) => updateLoadingScreen("logoUrl", event.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="loading-message">{t("admin.loadingScreen.message")}</Label>
            <Textarea
              id="loading-message"
              value={loadingScreen.message}
              onChange={(event) => updateLoadingScreen("message", event.target.value)}
              rows={3}
              placeholder={t("app.loadingMessage")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loading-background">{t("admin.loadingScreen.backgroundColor")}</Label>
            <Input
              id="loading-background"
              type="color"
              value={loadingScreen.backgroundColor}
              onChange={(event) => updateLoadingScreen("backgroundColor", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loading-text">{t("admin.loadingScreen.textColor")}</Label>
            <Input
              id="loading-text"
              type="color"
              value={loadingScreen.textColor}
              onChange={(event) => updateLoadingScreen("textColor", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loading-secondary-text">
              {t("admin.loadingScreen.secondaryTextColor")}
            </Label>
            <Input
              id="loading-secondary-text"
              type="color"
              value={loadingScreen.secondaryTextColor}
              onChange={(event) =>
                updateLoadingScreen("secondaryTextColor", event.target.value)
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loading-accent">{t("admin.loadingScreen.accentColor")}</Label>
            <Input
              id="loading-accent"
              type="color"
              value={loadingScreen.accentColor}
              onChange={(event) => updateLoadingScreen("accentColor", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loading-minimum-ms">
              {t("admin.loadingScreen.overlayMinimumMs")}
            </Label>
            <Input
              id="loading-minimum-ms"
              type="number"
              min={150}
              max={2000}
              step={50}
              value={loadingScreen.overlayMinimumMs}
              onChange={(event) =>
                updateLoadingScreen(
                  "overlayMinimumMs",
                  Number(event.target.value) || defaultLoadingScreenConfig.overlayMinimumMs,
                )
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="loading-animation">{t("admin.loadingScreen.animationStyle")}</Label>
            <Select
              value={loadingScreen.animationStyle}
              onValueChange={(value) =>
                updateLoadingScreen(
                  "animationStyle",
                  value as LoadingScreenConfig["animationStyle"],
                )
              }
            >
              <SelectTrigger id="loading-animation" className="bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="spinner">
                  {t("admin.loadingScreen.animations.spinner")}
                </SelectItem>
                <SelectItem value="dots">{t("admin.loadingScreen.animations.dots")}</SelectItem>
                <SelectItem value="bar">{t("admin.loadingScreen.animations.bar")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-3 rounded-md border bg-slate-50 p-4 sm:col-span-2">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="loading-route-overlay">
                  {t("admin.loadingScreen.showOnNavigation")}
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("admin.loadingScreen.showOnNavigationHint")}
                </p>
              </div>
              <Switch
                id="loading-route-overlay"
                checked={loadingScreen.showOnNavigation}
                onCheckedChange={(checked) => updateLoadingScreen("showOnNavigation", checked)}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="loading-action-overlay">
                  {t("admin.loadingScreen.showOnMajorActions")}
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("admin.loadingScreen.showOnMajorActionsHint")}
                </p>
              </div>
              <Switch
                id="loading-action-overlay"
                checked={loadingScreen.showOnMajorActions}
                onCheckedChange={(checked) => updateLoadingScreen("showOnMajorActions", checked)}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              className="w-auto border-slate-200 text-slate-900 gap-2"
              onClick={() => setLoadingScreen(defaultLoadingScreenConfig)}
            >
              <RotateCcw className="h-4 w-4" />
              {t("admin.loadingScreen.reset")}
            </Button>
            <Button
              variant="cta"
              className="ml-auto w-auto"
              onClick={handleSave}
              disabled={savingLoadingScreen}
            >
              {savingLoadingScreen ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t("common.save")}
            </Button>
          </div>
        </div>
        <div
          className="flex min-h-[360px] items-center justify-center rounded-md border p-6"
          style={{ backgroundColor: loadingScreen.backgroundColor, color: loadingScreen.textColor }}
        >
          <div className="flex max-w-xs flex-col items-center text-center">
            {loadingScreen.logoUrl ? (
              <img
                src={loadingScreen.logoUrl}
                alt=""
                className="mb-6 max-h-16 max-w-40 object-contain"
              />
            ) : (
              <div
                className="mb-6 flex h-14 w-14 items-center justify-center rounded-md text-xl font-bold text-white"
                style={{ backgroundColor: loadingScreen.accentColor }}
              >
                IH
              </div>
            )}
            {loadingScreen.animationStyle === "dots" ? (
              <div className="flex h-9 items-center justify-center gap-2">
                {[0, 1, 2].map((index) => (
                  <span
                    key={index}
                    className="h-2.5 w-2.5 animate-bounce rounded-full"
                    style={{
                      animationDelay: `${index * 120}ms`,
                      backgroundColor: loadingScreen.accentColor,
                    }}
                  />
                ))}
              </div>
            ) : loadingScreen.animationStyle === "bar" ? (
              <div className="h-2 w-40 overflow-hidden rounded-full bg-black/10">
                <div
                  className="h-full w-1/2 animate-[loading-bar_1.2s_ease-in-out_infinite] rounded-full"
                  style={{ backgroundColor: loadingScreen.accentColor }}
                />
              </div>
            ) : (
              <Loader2 className="h-8 w-8 animate-spin" style={{ color: loadingScreen.accentColor }} />
            )}
            <h3 className="mt-6 text-xl font-semibold">{loadingScreen.title}</h3>
            <p className="mt-2 text-sm leading-6" style={{ color: loadingScreen.secondaryTextColor }}>
              {loadingScreen.message || t("app.loadingMessage")}
            </p>
          </div>
        </div>
      </CardContent></div>
    </Card>
  );
};
