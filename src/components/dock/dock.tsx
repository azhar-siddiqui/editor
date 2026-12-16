import { useEffect, useState } from "react";
import { cn } from "cn";
import { format } from "date-fns";
import { IconLayoutGrid, IconLockOpen } from "@tabler/icons-react";

import { NAV_GROUPS, NAV_ITEMS, pageShortcut, type NavItem } from "@/components/navigation";
import { useNavigation } from "@/components/navigation-provider";
import { SHIFT } from "@/components/sidebar/shift-card";
import { USER, UserMenuItems } from "@/components/sidebar/user-menu";
import { modKey } from "@/components/title-bar/use-app-window";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCurrency } from "@/lib/format";

/** Popovers and menus open above the dock with the same gap. */
const POPUP_OFFSET = 12;

/**
 * Floating navigation dock for the "Dock" layout. Sits over the bottom of the content panel:
 * launcher on the left, pages in the middle, shift status, clock and account on the right.
 */
export function Dock() {
  return (
    // The full-width wrapper ignores the pointer so content beside the dock stays clickable.
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-4">
      <nav
        aria-label="Main"
        className="pointer-events-auto flex max-w-full items-center gap-1 rounded-2xl bg-popover/80 p-1.5 text-popover-foreground shadow-sm ring-1 ring-foreground/10 backdrop-blur-xl backdrop-saturate-150"
      >
        <Launcher />
        <DockDivider />
        <div className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <DockItem key={item.id} item={item} />
          ))}
        </div>
        <DockDivider />
        <ShiftStatus />
        <DockClock />
        <AccountButton />
      </nav>
    </div>
  );
}

function DockDivider() {
  return (
    <Separator
      orientation="vertical"
      className="mx-1 data-vertical:h-6 data-vertical:self-center"
    />
  );
}

function ShortcutHint({ id }: { id: NavItem["id"] }) {
  const n = pageShortcut(id);
  if (!n) return null;
  return <Kbd>{platformShortcut(n)}</Kbd>;
}

const platformShortcut = (key: string) => (modKey === "⌘" ? `⌘${key}` : `Ctrl ${key}`);

/**
 * A page button. Hovering lifts and magnifies it (and its neighbours a little) with a spring;
 * the open page gets a filled tile and a dot underneath. Motion is off when reduced.
 */
function DockItem({ item }: { item: NavItem }) {
  const { page, navigate } = useNavigation();
  const active = item.id === page;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            aria-label={item.badge ? `${item.title}, ${item.badge} new` : item.title}
            aria-current={active ? "page" : undefined}
            onClick={() => navigate(item.id)}
            className={cn(
              "relative size-11 rounded-xl text-muted-foreground",
              "transition-[translate,scale,background-color,color] duration-300 ease-spring",
              "motion-safe:hover:-translate-y-1.5 motion-safe:hover:scale-115",
              "motion-safe:[:hover+&]:-translate-y-0.5 motion-safe:[:hover+&]:scale-105",
              "motion-safe:[&:has(+:hover)]:-translate-y-0.5 motion-safe:[&:has(+:hover)]:scale-105",
              active && "bg-muted text-foreground *:[svg]:text-primary",
            )}
          />
        }
      >
        <item.icon className="size-5" />
        {item.badge && (
          <Badge className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 tabular-nums">
            {item.badge}
          </Badge>
        )}
        {active && (
          <span
            aria-hidden
            className="absolute -bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-primary"
          />
        )}
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={POPUP_OFFSET}>
        {item.title}
        <ShortcutHint id={item.id} />
      </TooltipContent>
    </Tooltip>
  );
}

/** Start-menu style launcher: every page, grouped, with its shortcut. */
function Launcher() {
  const { page, navigate } = useNavigation();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  aria-label="All pages"
                  className="size-11 rounded-xl text-muted-foreground aria-expanded:text-foreground"
                >
                  <IconLayoutGrid className="size-5" />
                </Button>
              }
            />
          }
        />
        <TooltipContent side="top" sideOffset={POPUP_OFFSET}>
          All pages
        </TooltipContent>
      </Tooltip>

      <PopoverContent side="top" align="start" sideOffset={POPUP_OFFSET} className="w-96 gap-3 p-3">
        <PopoverHeader>
          <PopoverTitle>Main Register</PopoverTitle>
          <PopoverDescription>Downtown store</PopoverDescription>
        </PopoverHeader>
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="grid gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{group.label}</span>
            <div className="grid grid-cols-4 gap-1">
              {group.items.map((item) => (
                <Button
                  key={item.id}
                  variant="ghost"
                  aria-current={item.id === page ? "page" : undefined}
                  onClick={() => {
                    navigate(item.id);
                    setOpen(false);
                  }}
                  className="h-auto flex-col gap-1.5 px-1 py-2 text-xs font-normal aria-[current=page]:bg-muted"
                >
                  <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-foreground in-aria-[current=page]:bg-primary in-aria-[current=page]:text-primary-foreground">
                    <item.icon className="size-5" />
                  </span>
                  <span className="w-full truncate">{item.title}</span>
                </Button>
              ))}
            </div>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** "Open" pill for the register shift; opens the shift summary. */
function ShiftStatus() {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            aria-label="Register open. Shift details"
            className="h-11 gap-2 rounded-xl px-3 text-muted-foreground aria-expanded:text-foreground"
          />
        }
      >
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        Open
      </PopoverTrigger>
      <PopoverContent side="top" align="end" sideOffset={POPUP_OFFSET} className="w-64 gap-3 p-3">
        <PopoverHeader>
          <PopoverTitle>Register open</PopoverTitle>
          <PopoverDescription>Since {SHIFT.openedAt}</PopoverDescription>
        </PopoverHeader>
        <div className="flex items-end justify-between text-xs">
          <div className="grid gap-0.5">
            <span className="text-muted-foreground">Cash in drawer</span>
            <span className="text-sm font-semibold tabular-nums">
              {formatCurrency(SHIFT.cashInDrawer)}
            </span>
          </div>
          <div className="grid gap-0.5 text-right">
            <span className="text-muted-foreground">Sales</span>
            <span className="text-sm font-semibold tabular-nums">{SHIFT.sales}</span>
          </div>
        </div>
        <Button variant="outline" className="w-full">
          <IconLockOpen data-icon="inline-start" />
          Close shift
        </Button>
      </PopoverContent>
    </Popover>
  );
}

/** Live time and date. Re-renders once a minute, on the minute. */
function DockClock() {
  const now = useMinuteClock();
  return (
    <time
      dateTime={now.toISOString()}
      className="hidden px-2 text-right leading-tight select-none sm:grid"
    >
      <span className="text-sm font-medium tabular-nums">{format(now, "h:mm a")}</span>
      <span className="text-xs text-muted-foreground">{format(now, "EEE d MMM")}</span>
    </time>
  );
}

function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const date = new Date();
      setNow(date);
      timer = setTimeout(tick, 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds()));
    };
    tick();
    return () => clearTimeout(timer);
  }, []);
  return now;
}

function AccountButton() {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  aria-label={`Account: ${USER.name}`}
                  className="size-11 rounded-xl"
                >
                  <Avatar className="size-8 rounded-lg after:rounded-lg">
                    <AvatarFallback className="rounded-lg bg-muted text-xs font-medium">
                      {USER.initials}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              }
            />
          }
        />
        <TooltipContent side="top" sideOffset={POPUP_OFFSET}>
          {USER.name}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent side="top" align="end" sideOffset={POPUP_OFFSET} className="w-56">
        <UserMenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
