import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { cn } from "cn";

function ScrollArea({
  className,
  children,
  viewportRef,
  viewportClassName,
  scrollArrows = false,
  scrollbars = "both",
  ...props
}: ScrollAreaPrimitive.Root.Props & {
  /** The scrolling element, e.g. for virtualized lists. */
  viewportRef?: React.Ref<HTMLDivElement>;
  className?: string;
  viewportClassName?: string;
  /**
   * Shows a chevron at the top or bottom edge while there is more to scroll that way, for
   * lists in menus and popovers. Off for pages, where the scrollbar is enough.
   */
  scrollArrows?: boolean;
  /** "vertical" never scrolls sideways (menus); content wider than the area is clipped. */
  scrollbars?: "vertical" | "both";
}) {
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn("group/scroll-area relative", className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        ref={viewportRef}
        data-slot="scroll-area-viewport"
        className={cn(
          "size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1",
          // !: Base UI sets overflow inline on the viewport.
          scrollbars === "vertical" && "overflow-x-hidden!",
          viewportClassName,
        )}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      {scrollArrows && <ScrollArrows />}
      <ScrollBar />
      {/* Only renders when content overflows sideways (e.g. wide data tables). */}
      {scrollbars === "both" && <ScrollBar orientation="horizontal" />}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
}

const SCROLL_ARROW_CLASS =
  "pointer-events-none absolute inset-x-0 z-10 flex h-5 justify-center from-popover to-transparent text-muted-foreground opacity-0 transition-opacity duration-150 [&_svg]:size-3.5";

/** Chevrons that fade in at an edge with more content beyond it (data-overflow-y-*). */
function ScrollArrows() {
  return (
    <>
      <div
        aria-hidden
        data-slot="scroll-area-arrow-up"
        className={cn(
          SCROLL_ARROW_CLASS,
          "top-0 items-start bg-linear-to-b group-data-overflow-y-start/scroll-area:opacity-100",
        )}
      >
        <IconChevronUp />
      </div>
      <div
        aria-hidden
        data-slot="scroll-area-arrow-down"
        className={cn(
          SCROLL_ARROW_CLASS,
          "bottom-0 items-end bg-linear-to-t group-data-overflow-y-end/scroll-area:opacity-100",
        )}
      >
        <IconChevronDown />
      </div>
    </>
  );
}

function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        // Overlay scrollbar: hidden at rest, fades in while scrolling or hovering, widens on hover.
        "group/scrollbar z-10 flex touch-none p-0.5 opacity-0 transition-[opacity,width,height] duration-200 select-none data-horizontal:h-2.5 data-horizontal:flex-col data-hovering:opacity-100 data-scrolling:opacity-100 data-scrolling:duration-0 data-vertical:h-full data-vertical:w-2.5 data-horizontal:hover:h-3 data-vertical:hover:w-3",
        className,
      )}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        data-slot="scroll-area-thumb"
        className="relative flex-1 rounded-full bg-foreground/20 transition-colors group-hover/scrollbar:bg-foreground/35 active:bg-foreground/45"
      />
    </ScrollAreaPrimitive.Scrollbar>
  );
}

export { ScrollArea, ScrollBar };
