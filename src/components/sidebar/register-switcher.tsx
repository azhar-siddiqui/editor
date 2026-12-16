import { useState } from "react";
import { IconBuildingStore, IconCheck, IconPlus, IconSelector } from "@tabler/icons-react";

import { modKey } from "@/components/title-bar/use-app-window";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

// Sample registers. Replace with the store's real registers.
const DEFAULT_REGISTER = { id: "main", name: "Main Register", location: "Downtown store" };
const REGISTERS = [
  DEFAULT_REGISTER,
  { id: "two", name: "Register 2", location: "Downtown store" },
  { id: "express", name: "Express Lane", location: "Downtown store" },
];

/** Sidebar header: which register this device is selling on, with a switcher. */
export function RegisterSwitcher() {
  const { isMobile } = useSidebar();
  const [activeId, setActiveId] = useState(DEFAULT_REGISTER.id);
  const active = REGISTERS.find((r) => r.id === activeId) ?? DEFAULT_REGISTER;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                tooltip={`${active.name} · ${active.location}`}
                className="data-popup-open:bg-sidebar-accent"
              />
            }
          >
            <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
              <IconBuildingStore className="size-4" />
            </span>
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate font-semibold">{active.name}</span>
              <span className="truncate text-xs text-muted-foreground">{active.location}</span>
            </span>
            <IconSelector className="ml-auto text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "bottom" : "right"}
            align="start"
            sideOffset={8}
            className="w-60"
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel>Registers</DropdownMenuLabel>
              {REGISTERS.map((register, i) => (
                <DropdownMenuItem key={register.id} onClick={() => setActiveId(register.id)}>
                  <span className="flex size-6 items-center justify-center rounded-md border">
                    <IconBuildingStore className="size-3.5" />
                  </span>
                  <span className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate">{register.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {register.location}
                    </span>
                  </span>
                  {register.id === activeId ? (
                    <IconCheck className="text-primary" />
                  ) : (
                    <DropdownMenuShortcut>
                      {modKey}
                      {i + 1}
                    </DropdownMenuShortcut>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-muted-foreground">
              <IconPlus /> Add register
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
