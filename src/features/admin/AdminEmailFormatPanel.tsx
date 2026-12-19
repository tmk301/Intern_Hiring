import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { CollapsibleCardHeader } from "@/components/ui/collapsible-card-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultEmailTemplateConfig,
  saveManagedSiteConfig,
  type EmailTemplateConfig,
  type ManagedSiteConfig,
} from "@/lib/siteConfig";
import { supabase } from "@/lib/supabase";
import { getErrorMessage } from "@/lib/formatters";

const EMAIL_TEMPLATE_IMAGE_BUCKET = "company";
const EMAIL_TEMPLATE_IMAGE_MAX_BYTES = 2 * 1024 * 1024;

const isDefaultBrandName = (name?: string) => {
  if (!name) return true;
  const normalized = name.trim().toLowerCase();
  return normalized === "" || normalized === "internhiring" || normalized === "intern hiring";
};

const isDefaultFontSize = (size?: number) => !size || size === 15;

const isDefaultFooterText = (text?: string) => {
  if (!text) return true;
  const normalized = text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u0111/g, "d")
    .replace(/\u0110/g, "d");

  const textNormalized = normalized.replace(/[^a-z0-9]/g, "");
  return (
    textNormalized === "" ||
    textNormalized.includes("emailnayduocguituhethong") ||
    textNormalized.includes("thisemailwassentfrominternhiring")
  );
};

const safeUploadFileName = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "email-header-image";

type AdminEmailFormatPanelProps = {
  title: string;
  token: string | null;
  managedConfig: ManagedSiteConfig;
  onConfigSaved: (config: ManagedSiteConfig) => void;
};

export const AdminEmailFormatPanel: React.FC<AdminEmailFormatPanelProps> = ({
  title,
  token,
  managedConfig,
  onConfigSaved,
}) => {
  const { t } = useTranslation();
  const [panelOpen, setPanelOpen] = React.useState(true);
  const emailImageInputRef = useRef<HTMLInputElement | null>(null);
  const [emailTemplate, setEmailTemplate] = useState<EmailTemplateConfig>(
    managedConfig.emailTemplate,
  );
  const [savingEmailTemplate, setSavingEmailTemplate] = useState(false);
  const [uploadingEmailImage, setUploadingEmailImage] = useState(false);
  const [isDraggingImage, setIsDraggingImage] = useState(false);

  useEffect(() => {
    setEmailTemplate(managedConfig.emailTemplate);
  }, [managedConfig.emailTemplate]);

  const updateEmailTemplate = <K extends keyof EmailTemplateConfig>(
    key: K,
    value: EmailTemplateConfig[K],
  ) => {
    setEmailTemplate((current) => ({ ...current, [key]: value }));
  };

  const handleSave = async () => {
    if (!token) return;
    setSavingEmailTemplate(true);
    try {
      const nextConfig: ManagedSiteConfig = {
        ...managedConfig,
        emailTemplate: {
          ...emailTemplate,
          fontSize: Math.max(
            12,
            Math.min(25, Number(emailTemplate.fontSize) || defaultEmailTemplateConfig.fontSize),
          ),
        },
      };
      const savedConfig = await saveManagedSiteConfig(nextConfig, token);
      onConfigSaved(savedConfig);
      setEmailTemplate(savedConfig.emailTemplate);
      toast.success(t("admin.emailFormat.saveSuccess"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.emailFormat.saveError")));
    } finally {
      setSavingEmailTemplate(false);
    }
  };

  const uploadEmailHeaderImage = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error(t("admin.emailFormat.imageInvalid"));
      return;
    }
    if (file.size > EMAIL_TEMPLATE_IMAGE_MAX_BYTES) {
      toast.error(t("admin.emailFormat.imageTooLarge"));
      return;
    }

    setUploadingEmailImage(true);
    try {
      const {
        data: { user: supabaseUser },
      } = await supabase.auth.getUser();

      if (!supabaseUser) {
        throw new Error("Not authenticated");
      }

      const filePath = `${supabaseUser.id}/email-template/${Date.now()}-${crypto.randomUUID()}-${safeUploadFileName(file.name)}`;
      const { error } = await supabase.storage
        .from(EMAIL_TEMPLATE_IMAGE_BUCKET)
        .upload(filePath, file, { cacheControl: "3600", upsert: false });

      if (error) throw error;

      const publicUrl = supabase.storage
        .from(EMAIL_TEMPLATE_IMAGE_BUCKET)
        .getPublicUrl(filePath).data.publicUrl;
      updateEmailTemplate("headerImageUrl", publicUrl);
      toast.success(t("admin.emailFormat.imageUploadSuccess"));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("admin.emailFormat.imageUploadError")));
    } finally {
      setUploadingEmailImage(false);
    }
  };

  const handleEmailHeaderImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    await uploadEmailHeaderImage(file);
  };

  return (
    <Card>
      <CollapsibleCardHeader open={panelOpen} onToggle={() => setPanelOpen((current) => !current)}><CardTitle>{title}</CardTitle></CollapsibleCardHeader>
      <div hidden={!panelOpen}><CardContent className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="email-brand">{t("admin.emailFormat.brandName")}</Label>
            <Input
              id="email-brand"
              value={isDefaultBrandName(emailTemplate.brandName) ? "" : emailTemplate.brandName}
              onChange={(event) => updateEmailTemplate("brandName", event.target.value)}
              placeholder="InternHiring"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-font-size">{t("admin.emailFormat.fontSize")}</Label>
            <Input
              id="email-font-size"
              type="number"
              min={12}
              max={25}
              value={isDefaultFontSize(emailTemplate.fontSize) ? "" : emailTemplate.fontSize || ""}
              onChange={(event) => {
                const val = event.target.value;
                updateEmailTemplate("fontSize", val ? Number(val) : 15);
              }}
              placeholder="15"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-background">{t("admin.emailFormat.backgroundColor")}</Label>
            <Input
              id="email-background"
              type="color"
              value={emailTemplate.backgroundColor}
              onChange={(event) => updateEmailTemplate("backgroundColor", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-card-color">{t("admin.emailFormat.cardColor")}</Label>
            <Input
              id="email-card-color"
              type="color"
              value={emailTemplate.cardColor}
              onChange={(event) => updateEmailTemplate("cardColor", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-text-color">{t("admin.emailFormat.textColor")}</Label>
            <Input
              id="email-text-color"
              type="color"
              value={emailTemplate.textColor}
              onChange={(event) => updateEmailTemplate("textColor", event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-accent-color">{t("admin.emailFormat.accentColor")}</Label>
            <Input
              id="email-accent-color"
              type="color"
              value={emailTemplate.accentColor}
              onChange={(event) => updateEmailTemplate("accentColor", event.target.value)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("admin.emailFormat.headerImage")}</Label>
            <input
              ref={emailImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleEmailHeaderImageUpload}
            />
            {emailTemplate.headerImageUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingImage(true);
                }}
                onDragLeave={() => setIsDraggingImage(false)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setIsDraggingImage(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) await uploadEmailHeaderImage(file);
                }}
                className={`relative rounded-lg border-2 border-dashed p-4 flex flex-col items-center justify-center group min-h-[140px] transition-all duration-200 ${
                  isDraggingImage
                    ? "border-primary bg-primary/5 scale-[1.02]"
                    : "border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-slate-50/80"
                }`}
              >
                <img
                  src={emailTemplate.headerImageUrl}
                  alt="Header template"
                  className="max-h-28 object-contain rounded transition group-hover:blur-[1px]"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2 rounded-lg">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => emailImageInputRef.current?.click()}
                    disabled={uploadingEmailImage}
                  >
                    <Upload className="h-4 w-4 mr-1" />
                    {t("admin.emailFormat.uploadImage")}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => updateEmailTemplate("headerImageUrl", "")}
                    disabled={uploadingEmailImage}
                  >
                    <Trash2 className="h-4 w-4 mr-1" />
                    {t("admin.emailFormat.clearImage")}
                  </Button>
                </div>
                {uploadingEmailImage && (
                  <div className="absolute inset-0 bg-white/80 flex items-center justify-center rounded-lg">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                )}
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingImage(true);
                }}
                onDragLeave={() => setIsDraggingImage(false)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setIsDraggingImage(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) await uploadEmailHeaderImage(file);
                }}
                onClick={() => emailImageInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-200 min-h-[140px] ${
                  isDraggingImage
                    ? "border-primary bg-primary/5 scale-[1.02]"
                    : "border-slate-300 hover:border-primary/50 bg-slate-50/50 hover:bg-slate-50 hover:shadow-sm"
                }`}
              >
                {uploadingEmailImage ? (
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                ) : (
                  <>
                    <Upload className="mb-2 h-6 w-6 text-slate-400 group-hover:text-primary transition-colors duration-200" />
                    <span className="text-sm font-medium text-slate-700 text-center">
                      {t("admin.emailFormat.dragDropText")}
                    </span>
                    <span className="text-xs text-muted-foreground mt-1 text-center">
                      {t("admin.emailFormat.imageHint")}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="email-footer">{t("admin.emailFormat.footerText")}</Label>
            <Textarea
              id="email-footer"
              value={isDefaultFooterText(emailTemplate.footerText) ? "" : emailTemplate.footerText}
              onChange={(event) => updateEmailTemplate("footerText", event.target.value)}
              placeholder={t("admin.emailFormat.defaultFooter")}
              rows={3}
            />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              className="w-auto border-slate-200 text-slate-900 gap-2"
              onClick={() => setEmailTemplate(defaultEmailTemplateConfig)}
            >
              <RotateCcw className="h-4 w-4" />
              {t("admin.emailFormat.reset")}
            </Button>
            <Button
              variant="cta"
              className="ml-auto w-auto"
              onClick={handleSave}
              disabled={savingEmailTemplate}
            >
              {savingEmailTemplate ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {t("common.save")}
            </Button>
          </div>
        </div>
        <div
          className="rounded-md border p-4"
          style={{ backgroundColor: emailTemplate.backgroundColor }}
        >
          <div
            className="mx-auto rounded-md border border-slate-200 p-5"
            style={{ backgroundColor: emailTemplate.cardColor }}
          >
            {emailTemplate.headerImageUrl && (
              <img
                src={emailTemplate.headerImageUrl}
                alt=""
                className="mb-5 max-h-64 w-full rounded-md object-contain"
              />
            )}
            <div className="mb-4 text-sm font-bold" style={{ color: emailTemplate.accentColor }}>
              {emailTemplate.brandName || "InternHiring"}
            </div>
            <h3 className="mb-3 text-xl font-semibold text-slate-950">
              {t("admin.emailFormat.previewTitle")}
            </h3>
            <div
              className="space-y-3 leading-7"
              style={{ color: emailTemplate.textColor, fontSize: `${emailTemplate.fontSize}px` }}
            >
              <p>{t("admin.emailFormat.previewGreeting")}</p>
              <p>
                {t("admin.emailFormat.previewBody", {
                  defaultValue: t("admin.auditLogs.testDescription"),
                })}
              </p>
            </div>
            <div className="my-5 h-px bg-slate-200" />
            <p className="text-center text-xs text-slate-500">
              {emailTemplate.footerText || t("admin.emailFormat.defaultFooter")}
            </p>
          </div>
        </div>
      </CardContent></div>
    </Card>
  );
};
