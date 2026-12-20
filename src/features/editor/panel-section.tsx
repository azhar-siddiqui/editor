import { IconChevronDown } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/** A titled, collapsible group in the properties panel. */
export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Collapsible defaultOpen className="flex flex-col gap-3">
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="group -mx-2 justify-between px-2 font-semibold aria-expanded:bg-transparent hover:aria-expanded:bg-muted"
          />
        }
      >
        {title}
        <IconChevronDown className="transition-transform group-data-panel-open:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}

/** A label and its value on one line. */
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate tabular-nums">{value}</span>
    </div>
  );
}
