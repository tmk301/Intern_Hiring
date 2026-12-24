import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Code2, FileText, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { MicroTaskFormat } from "@/lib/api";

type MicroTaskEditorPanelProps = {
  taskFormat: MicroTaskFormat;
  codeLanguage?: string | null;
  starterCode?: string | null;
  value: string;
  onChange: (nextValue: string) => void;
  onPaste: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  disabled?: boolean;
};

type MarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3 | 4; text: string }
  | { type: "code"; language: string; content: string }
  | { type: "hr" }
  | { type: "blockquote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "paragraph"; lines: string[] };

const INLINE_TOKEN_REGEX =
  /`([^`\n]+)`|\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

function renderInlineMarkdown(text: string, keyPrefix: string, depth = 0): React.ReactNode[] {
  if (!text) return [];
  if (depth > 4) return [text];

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let tokenIndex = 0;

  for (const match of text.matchAll(INLINE_TOKEN_REGEX)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      nodes.push(text.slice(lastIndex, matchIndex));
    }

    const key = `${keyPrefix}-${tokenIndex++}`;
    if (match[1] !== undefined) {
      nodes.push(
        <code
          key={key}
          className="rounded border border-slate-200/80 bg-slate-100 px-1.5 py-0.5 font-mono text-[0.85em] text-primary-dark"
        >
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900">
          <em className="italic">{renderInlineMarkdown(match[2], `${key}-bi`, depth + 1)}</em>
        </strong>,
      );
    } else if (match[3] !== undefined || match[4] !== undefined) {
      const inner = match[3] ?? match[4] ?? "";
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900">
          {renderInlineMarkdown(inner, `${key}-b`, depth + 1)}
        </strong>,
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <em key={key} className="italic">
          {renderInlineMarkdown(match[5], `${key}-i`, depth + 1)}
        </em>,
      );
    } else if (match[6] !== undefined && match[7] !== undefined) {
      nodes.push(
        <a
          key={key}
          href={match[7]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline hover:text-primary-dark"
        >
          {renderInlineMarkdown(match[6], `${key}-a`, depth + 1)}
        </a>,
      );
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function isSpecialBlockStart(trimmed: string): boolean {
  return (
    trimmed.startsWith("```") ||
    /^(-{3,}|\*{3,})$/.test(trimmed) ||
    /^#{1,4}\s+/.test(trimmed) ||
    /^>\s?/.test(trimmed) ||
    /^[-*+]\s+/.test(trimmed) ||
    /^\d+\.\s+/.test(trimmed)
  );
}

function parseSimpleMarkdown(input: string): MarkdownBlock[] {
  const lines = input.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", language, content: codeLines.join("\n") });
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = Math.min(4, headingMatch[1].length) as 1 | 2 | 3 | 4;
      blocks.push({ type: "heading", level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== "" && !isSpecialBlockStart(lines[i].trim())) {
      paragraphLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: "paragraph", lines: paragraphLines });
  }

  return blocks;
}

export const SafeMarkdownPreview: React.FC<{ content: string; emptyMessage: string }> = ({
  content,
  emptyMessage,
}) => {
  const blocks = useMemo(() => parseSimpleMarkdown(content), [content]);

  if (!content.trim()) {
    return <p className="text-sm italic text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-3 text-sm leading-6 text-slate-800">
      {blocks.map((block, index) => {
        if (block.type === "hr") {
          return <hr key={index} className="my-3 border-slate-200" />;
        }
        if (block.type === "heading") {
          const contentNodes = renderInlineMarkdown(block.text, `h-${index}`);
          if (block.level === 1) {
            return (
              <h2 key={index} className="text-lg font-bold text-slate-950">
                {contentNodes}
              </h2>
            );
          }
          if (block.level === 2) {
            return (
              <h3 key={index} className="text-base font-semibold text-slate-950">
                {contentNodes}
              </h3>
            );
          }
          return (
            <h4 key={index} className="text-sm font-semibold text-slate-900">
              {contentNodes}
            </h4>
          );
        }
        if (block.type === "code") {
          return (
            <pre
              key={index}
              className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs leading-5 text-slate-100"
            >
              <code>{block.content}</code>
            </pre>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote
              key={index}
              className="space-y-1 border-l-4 border-[#2463EB]/40 bg-blue-50/40 py-1.5 pl-3.5 pr-2 text-slate-700"
            >
              {block.lines.map((qLine, qIdx) => (
                <p key={qIdx}>{renderInlineMarkdown(qLine, `q-${index}-${qIdx}`)}</p>
              ))}
            </blockquote>
          );
        }
        if (block.type === "ul") {
          return (
            <ul key={index} className="list-disc space-y-1.5 pl-5">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineMarkdown(item, `ul-${index}-${itemIdx}`)}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "ol") {
          return (
            <ol key={index} className="list-decimal space-y-1.5 pl-5">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineMarkdown(item, `ol-${index}-${itemIdx}`)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={index} className="leading-relaxed">
            {block.lines.map((pLine, pIdx) => (
              <React.Fragment key={pIdx}>
                {pIdx > 0 && <br />}
                {renderInlineMarkdown(pLine, `p-${index}-${pIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};

export const MicroTaskEditorPanel: React.FC<MicroTaskEditorPanelProps> = ({
  taskFormat,
  codeLanguage,
  starterCode,
  value,
  onChange,
  onPaste,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [allowTabEscape, setAllowTabEscape] = useState(false);

  const isCodeEditor = taskFormat === "CODE_EDITOR";
  const lineCount = value ? value.split("\n").length : 1;
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  const handleCodeKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isCodeEditor) return;

    if (event.key === "Escape") {
      setAllowTabEscape(true);
      return;
    }

    if (event.key === "Tab" && !allowTabEscape) {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange(next);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
      return;
    }

    if (allowTabEscape && event.key !== "Tab") {
      setAllowTabEscape(false);
    }
  };

  const renderHeader = () => (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {isCodeEditor ? (
          <Code2 className="h-4 w-4 text-primary" />
        ) : (
          <FileText className="h-4 w-4 text-primary" />
        )}
        <span className="text-sm font-semibold text-slate-900">
          {t("microTask.workspace.editorHeading")}
        </span>
        {isCodeEditor && codeLanguage && (
          <Badge variant="outline" className="border-primary/30 bg-primary/10 font-mono text-xs text-primary-dark">
            {codeLanguage}
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
        {isCodeEditor ? (
          <span>{t("microTask.workspace.lineCount", { count: lineCount })}</span>
        ) : (
          <span>{t("microTask.workspace.wordCount", { count: wordCount })}</span>
        )}
        <span>{t("microTask.workspace.charCount", { count: value.length })}</span>
        {starterCode && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => setResetDialogOpen(true)}
            className="h-7 gap-1.5 px-2.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t("microTask.workspace.resetStarter")}
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-soft">
      {renderHeader()}

      {isCodeEditor ? (
        <div className="flex flex-col">
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onPaste={onPaste}
            onKeyDown={handleCodeKeyDown}
            onBlur={() => setAllowTabEscape(false)}
            disabled={disabled}
            spellCheck={false}
            maxLength={100000}
            aria-label={t("microTask.workspace.editorHeading")}
            className="min-h-[380px] resize-y rounded-none border-0 bg-slate-950 p-4 font-mono text-sm leading-6 text-slate-100 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
            {t("microTask.workspace.tabHint")}
          </div>
        </div>
      ) : (
        <Tabs defaultValue="write" className="flex flex-col">
          <div className="border-b border-slate-200 bg-white px-4 py-2">
            <TabsList className="h-8 border border-slate-200 bg-slate-200/75 p-0.5">
              <TabsTrigger
                value="write"
                className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-primary-dark data-[state=active]:shadow-sm"
              >
                {t("microTask.workspace.writeTab")}
              </TabsTrigger>
              <TabsTrigger
                value="preview"
                className="text-xs data-[state=active]:bg-white data-[state=active]:font-semibold data-[state=active]:text-primary-dark data-[state=active]:shadow-sm"
              >
                {t("microTask.workspace.previewTab")}
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="write" className="m-0">
            <Textarea
              ref={textareaRef}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onPaste={onPaste}
              disabled={disabled}
              maxLength={100000}
              aria-label={t("microTask.workspace.editorHeading")}
              className="min-h-[380px] resize-y rounded-none border-0 p-4 text-sm leading-6 text-slate-900 focus-visible:ring-0 focus-visible:ring-offset-0"
            />
          </TabsContent>
          <TabsContent value="preview" className="m-0 min-h-[380px] p-4">
            <SafeMarkdownPreview
              content={value}
              emptyMessage={t("microTask.workspace.emptyPreview")}
            />
          </TabsContent>
        </Tabs>
      )}

      <AlertDialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("microTask.workspace.resetStarterConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("microTask.workspace.resetStarterConfirmDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                onChange(starterCode ?? "");
                setResetDialogOpen(false);
              }}
            >
              {t("microTask.workspace.resetStarter")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MicroTaskEditorPanel;
