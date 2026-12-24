import React, { useRef, useState } from "react";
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const insertionRef = useRef<{ start: number; end: number } | null>(null);
  const isVi = i18n.resolvedLanguage?.startsWith("vi");

  const insertBlock = (block: StudioSlashBlock) => {
    const snippet = isVi ? block.markdownVi : block.markdownEn;
    const position = insertionRef.current ?? { start: value.length, end: value.length };
    const before = value.slice(0, position.start);
    const after = value.slice(position.end);
    const prefix = before && !before.endsWith("\n") ? "\n\n" : "";
    const suffix = after && !after.startsWith("\n") ? "\n" : "";
    const inserted = `${prefix}${snippet}${suffix}`;
    onChange(`${before}${inserted}${after}`);
    setSlashOpen(false);
    insertionRef.current = null;
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(before.length + inserted.length, before.length + inserted.length);
    });
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-foreground">{t("hiringStudio.editorTitle")}</h3>
          <p className="text-xs text-muted-foreground">{t("hiringStudio.slashHint")}</p>
        </div>

        <Popover open={slashOpen} onOpenChange={(open) => {
          if (open) {
            const textarea = textareaRef.current;
            insertionRef.current = textarea ? { start: textarea.selectionStart, end: textarea.selectionEnd } : null;
          }
          setSlashOpen(open);
        }}>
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
          <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-0" onCloseAutoFocus={(event) => { event.preventDefault(); textareaRef.current?.focus(); }}>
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
        ref={textareaRef}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t("recruiter.form.jobDescriptionPlaceholder")}
        className="min-h-[240px] resize-y border-slate-200 bg-slate-50/40 text-sm leading-6 text-foreground"
      />
    </div>
  );
};

export default StudioBlockEditor;
