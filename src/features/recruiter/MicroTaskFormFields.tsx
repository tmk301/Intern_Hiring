import React from "react";
import { useTranslation } from "react-i18next";
import { Code2, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { MicroTaskFormat } from "@/lib/api";
import type { MicroTaskFormState } from "@/features/recruiter/microTaskFormUtils";

const DURATION_PRESETS = [15, 20, 30, 45] as const;

type MicroTaskFormFieldsProps = {
  value: MicroTaskFormState;
  onChange: (next: MicroTaskFormState) => void;
  disabled?: boolean;
};

export const MicroTaskFormFields: React.FC<MicroTaskFormFieldsProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const { t } = useTranslation();

  const updateField = <K extends keyof MicroTaskFormState>(field: K, nextValue: MicroTaskFormState[K]) => {
    onChange({ ...value, [field]: nextValue });
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#2463EB]/25 bg-white p-4 sm:p-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
            {value.taskFormat === "CODE_EDITOR" ? (
              <Code2 className="h-4 w-4 text-[#2463EB]" aria-hidden="true" />
            ) : (
              <FileText className="h-4 w-4 text-[#2463EB]" aria-hidden="true" />
            )}
            <h4 className="text-sm font-bold text-slate-900">{t("blindMode.form.taskSectionTitle")}</h4>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="micro-task-title">{t("blindMode.form.taskTitleLabel")} *</Label>
              <Input
                id="micro-task-title"
                value={value.title}
                disabled={disabled}
                onChange={(event) => updateField("title", event.target.value)}
                placeholder={t("blindMode.form.taskTitlePlaceholder")}
                className="h-11 bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="micro-task-format">{t("blindMode.form.taskFormatLabel")}</Label>
              <Select
                value={value.taskFormat}
                disabled={disabled}
                onValueChange={(nextFormat) => updateField("taskFormat", nextFormat as MicroTaskFormat)}
              >
                <SelectTrigger id="micro-task-format" className="h-11 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TEXT_MARKDOWN">
                    {t("blindMode.jobDetail.formatTextMarkdown")}
                  </SelectItem>
                  <SelectItem value="CODE_EDITOR">
                    {t("blindMode.jobDetail.formatCodeEditor")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="micro-task-duration">{t("blindMode.form.durationLabel")}</Label>
              <div className="flex flex-wrap items-center gap-2">
                {DURATION_PRESETS.map((minutes) => {
                  const active = value.durationMinutes === minutes;
                  return (
                    <button
                      key={minutes}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => updateField("durationMinutes", minutes)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2463EB] focus-visible:ring-offset-2 ${
                        active
                          ? "border-[#2463EB] bg-[#2463EB] text-white"
                          : "border-slate-200 bg-white text-slate-700 enabled:hover:border-primary enabled:hover:bg-primary enabled:hover:text-white"
                      }`}
                    >
                      {t("blindMode.form.durationOption", { minutes })}
                    </button>
                  );
                })}
                <Input
                  id="micro-task-duration"
                  type="number"
                  min={10}
                  max={45}
                  value={value.durationMinutes}
                  disabled={disabled}
                  onChange={(event) => {
                    const parsed = Number(event.target.value);
                    updateField("durationMinutes", Number.isFinite(parsed) ? parsed : 20);
                  }}
                  className="h-9 w-24 bg-white"
                />
              </div>
            </div>

            {value.taskFormat === "CODE_EDITOR" && (
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="micro-task-language">{t("blindMode.form.codeLanguageLabel")}</Label>
                <Input
                  id="micro-task-language"
                  value={value.codeLanguage}
                  disabled={disabled}
                  onChange={(event) => updateField("codeLanguage", event.target.value)}
                  placeholder={t("blindMode.form.codeLanguagePlaceholder")}
                  className="h-11 bg-white"
                />
              </div>
            )}

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="micro-task-prompt">{t("blindMode.form.promptLabel")} *</Label>
              <Textarea
                id="micro-task-prompt"
                value={value.prompt}
                disabled={disabled}
                onChange={(event) => updateField("prompt", event.target.value)}
                placeholder={t("blindMode.form.promptPlaceholder")}
                className="min-h-32 bg-white"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="micro-task-starter">{t("blindMode.form.starterCodeLabel")}</Label>
              <Textarea
                id="micro-task-starter"
                value={value.starterCode}
                disabled={disabled}
                onChange={(event) => updateField("starterCode", event.target.value)}
                placeholder={t("blindMode.form.starterCodePlaceholder")}
                className={`min-h-24 bg-white ${value.taskFormat === "CODE_EDITOR" ? "font-mono text-xs" : ""}`}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="micro-task-fallback-defense">
                {t("blindMode.form.fallbackDefenseLabel")} *
              </Label>
              <Textarea
                id="micro-task-fallback-defense"
                value={value.fallbackDefenseQuestion}
                disabled={disabled}
                onChange={(event) => updateField("fallbackDefenseQuestion", event.target.value)}
                placeholder={t("blindMode.form.fallbackDefensePlaceholder")}
                className="min-h-20 bg-white"
              />
              <p className="text-xs text-muted-foreground">
                {t("blindMode.form.fallbackDefenseHelper")}
              </p>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="micro-task-rubric">{t("blindMode.form.rubricLabel")}</Label>
              <Textarea
                id="micro-task-rubric"
                value={value.evaluationRubric}
                disabled={disabled}
                onChange={(event) => updateField("evaluationRubric", event.target.value)}
                placeholder={t("blindMode.form.rubricPlaceholder")}
                className="min-h-24 bg-white"
              />
              <p className="text-xs text-muted-foreground">{t("blindMode.form.rubricHelper")}</p>
            </div>
          </div>
    </div>
  );
};
