import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Slash } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { STUDIO_SLASH_BLOCKS, type StudioSlashBlock } from "@/features/studio/studioTemplates";

type StudioBlockEditorProps = {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
};

export const StudioBlockEditor: React.FC<StudioBlockEditorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  const { t, i18n } = useTranslation();
  const [slashOpen, setSlashOpen] = useState(false);
  const isVi = i18n.resolvedLanguage?.startsWith("vi");

  const insertBlock = (block: StudioSlashBlock) => {
    const snippet = isVi ? block.markdownVi : block.markdownEn;
    const cleaned = value.endsWith("/") ? value.slice(0, -1) : value;
    const separator = cleaned.trim().length > 0 ? "\n\n" : "";
    onChange(`${cleaned.trimEnd()}${separator}${snippet}`);
    setSlashOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "/") {
      const target = event.currentTarget;
      const cursor = target.selectionStart;
      const charBefore = cursor > 0 ? value[cursor - 1] : "\n";
      if (charBefore === "\n" || cursor === 0) {
        setSlashOpen(true);
      }
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#252D37]">{t("hiringStudio.editorTitle")}</h3>
          <p className="text-xs text-[#65758B]">{t("hiringStudio.slashHint")}</p>
        </div>

        <Popover open={slashOpen} onOpenChange={setSlashOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              size="sm"
              disabled={disabled}
              className="gap-1.5 bg-primary text-white hover:bg-primary-dark"
            >
              <Plus className="h-3.5 w-3.5 text-white" aria-hidden="true" />
              {t("hiringStudio.insertBlockButton")}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-0">
            <Command>
              <CommandInput placeholder={t("hiringStudio.slashSearchPlaceholder")} />
              <CommandList>
                <CommandEmpty>{t("hiringStudio.slashEmpty")}</CommandEmpty>
                <CommandGroup>
                  {STUDIO_SLASH_BLOCKS.map((block) => (
                    <CommandItem
                      key={block.id}
                      value={t(block.labelKey)}
                      onSelect={() => insertBlock(block)}
                      className="group cursor-pointer gap-2 hover:bg-primary hover:text-white data-[selected=true]:!bg-primary data-[selected=true]:!text-white"
                    >
                      <Slash className="h-3.5 w-3.5 text-primary group-hover:!text-white group-data-[selected=true]:!text-white" aria-hidden="true" />
                      <span>{t(block.labelKey)}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      <Textarea
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t("recruiter.form.jobDescriptionPlaceholder")}
        className="min-h-[240px] resize-y border-slate-200 bg-slate-50/40 text-sm leading-6 text-[#252D37]"
      />
    </div>
  );
};

export default StudioBlockEditor;
