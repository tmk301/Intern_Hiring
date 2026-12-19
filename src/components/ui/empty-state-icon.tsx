import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function EmptyStateIcon({ className }: { className?: string }) {
  return (
    <span className={cn("mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary", className)} aria-hidden="true">
      <Inbox className="h-7 w-7" />
    </span>
  );
}

export function EmptyStateMessage({ children, className }: { children: ReactNode; className?: string }) {
  return <div role="status" className={cn("py-8 text-center text-sm text-muted-foreground", className)}><EmptyStateIcon /><p>{children}</p></div>;
}
