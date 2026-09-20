"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";

export function MobileDisclosure({ title, children }: { title: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();

  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((current) => !current)}
        className="mt-5 flex min-h-11 w-full items-center justify-between gap-3 border-t border-border pt-3 text-left text-sm text-muted sm:hidden"
      >
        {title}
        <ChevronDown className={cn("h-4 w-4 shrink-0", expanded && "rotate-180")} aria-hidden />
      </button>
      <div id={contentId} className={cn(!expanded && "hidden", "sm:block")}>
        {children}
      </div>
    </div>
  );
}
