import {
  IconKeyboard,
  IconLock,
  IconLogout,
  IconSelector,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";

import { modKey } from "@/components/title-bar/use-app-window";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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

// Sample signed-in staff member. Replace with the real session.
export const USER = { name: "Store Manager", role: "Manager", initials: "SM" };

/** Sidebar footer: signed-in staff member and account actions. */
export function UserMenu() {
  const { isMobile } = useSidebar();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                tooltip={USER.name}
                className="data-popup-open:bg-sidebar-accent"
              />
            }
          >
            <Avatar className="size-8 rounded-lg after:rounded-lg">
              <AvatarFallback className="rounded-lg bg-sidebar-accent text-xs font-medium text-sidebar-accent-foreground">
                {USER.initials}
              </AvatarFallback>
            </Avatar>
            <span className="grid min-w-0 flex-1 text-left leading-tight">
              <span className="truncate font-medium">{USER.name}</span>
              <span className="truncate text-xs text-muted-foreground">{USER.role}</span>
            </span>
            <IconSelector className="ml-auto text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={8}
            className="w-56"
          >
            <UserMenuItems />
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Account menu entries, shared by the sidebar footer and the dock. */
export function UserMenuItems() {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuLabel className="font-normal">
          <span className="block text-sm font-medium text-foreground">{USER.name}</span>
          <span className="block text-xs text-muted-foreground">{USER.role}</span>
        </DropdownMenuLabel>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuItem>
        <IconUser /> Profile
      </DropdownMenuItem>
      <DropdownMenuItem>
        <IconSettings /> Settings
      </DropdownMenuItem>
      <DropdownMenuItem>
        <IconKeyboard /> Keyboard shortcuts
        <DropdownMenuShortcut>{modKey}/</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem>
        <IconLock /> Lock register
        <DropdownMenuShortcut>{modKey}L</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive">
        <IconLogout /> Sign out
      </DropdownMenuItem>
    </>
  );
}
