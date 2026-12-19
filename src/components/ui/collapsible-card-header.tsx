import type { ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { CardHeader } from "@/components/ui/card";

type CollapsibleCardHeaderProps = {
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

export function CollapsibleCardHeader({ open, onToggle, children }: CollapsibleCardHeaderProps) {
  return (
    <CardHeader className="p-0">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full items-center justify-between gap-3 rounded-t-lg px-6 py-5 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {children}
        {open ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />}
      </button>
    </CardHeader>
  );
}
