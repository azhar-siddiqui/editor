import { cn } from "cn";

import type { LayoutId } from "./appearance";

/** Tiny schematic of each layout for the Appearance menu. Uses theme tokens only. */
export function LayoutPreview({ layout }: { layout: LayoutId }) {
  const chrome = "bg-muted";
  return (
    <div
      aria-hidden
      className={cn(
        "relative flex aspect-[4/3] w-full overflow-hidden rounded-sm ring-1 ring-border",
        layout === "topnav" ? "flex-col" : "flex-row",
        layout === "inset" ? chrome : "bg-background",
      )}
    >
      {layout === "dock" ? null : layout === "topnav" ? (
        <div className={cn("flex h-1/5 shrink-0 items-center gap-1 border-b px-1.5", chrome)}>
          <span className="h-1 w-3 rounded-full bg-primary" />
          <Line className="w-3" />
          <Line className="w-3" />
          <Line className="w-3" />
        </div>
      ) : (
        <div
          className={cn(
            "flex shrink-0 flex-col gap-1 p-1.5",
            layout === "rail" ? "w-1/6 items-center px-0" : "w-[30%]",
            (layout === "classic" || layout === "rail") && cn(chrome, "border-r"),
            layout === "floating" && cn(chrome, "m-1 rounded-sm shadow-xs ring-1 ring-border"),
          )}
        >
          {layout === "rail" ? (
            <>
              <span className="size-1.5 rounded-full bg-primary" />
              <span className="size-1.5 rounded-full bg-foreground/20" />
              <span className="size-1.5 rounded-full bg-foreground/20" />
            </>
          ) : (
            <>
              <span className="h-1 w-full rounded-full bg-primary" />
              <Line />
              <Line />
              <Line className="w-2/3" />
            </>
          )}
        </div>
      )}

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-1 p-1.5",
          layout === "inset" && "m-1 ml-0 rounded-sm bg-background ring-1 ring-border",
        )}
      >
        <Line className="w-1/2 bg-foreground/30" />
        <div className="grid flex-1 grid-cols-3 gap-1">
          <span className="rounded-xs bg-foreground/10" />
          <span className="rounded-xs bg-foreground/10" />
          <span className="rounded-xs bg-foreground/10" />
          <span className="col-span-3 rounded-xs bg-foreground/10" />
        </div>
      </div>

      {layout === "dock" && (
        <div className="absolute inset-x-0 bottom-1 flex justify-center">
          <div className="flex items-center gap-0.5 rounded-sm bg-popover p-0.5 shadow-xs ring-1 ring-border">
            <span className="size-1.5 rounded-xs bg-primary" />
            <span className="size-1.5 rounded-xs bg-foreground/20" />
            <span className="size-1.5 rounded-xs bg-foreground/20" />
            <span className="size-1.5 rounded-xs bg-foreground/20" />
          </div>
        </div>
      )}
    </div>
  );
}

function Line({ className }: { className?: string }) {
  return <span className={cn("h-1 w-full rounded-full bg-foreground/20", className)} />;
}
