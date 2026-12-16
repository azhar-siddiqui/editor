import { IconBuildingStore } from "@tabler/icons-react";

import { useLayout } from "@/components/appearance/appearance-provider";
import { NAV_GROUPS, type NavGroup as NavGroupConfig } from "@/components/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

export function AppSidebar() {
  const layout = useLayout();
  if (!layout.sidebar) return null;

  return (
    // The title bar sits above the sidebar, so offset the fixed sidebar container below it.
    <Sidebar
      variant={layout.sidebar}
      collapsible="icon"
      className="top-(--titlebar-height) h-auto border-sidebar-border"
    >
      <SidebarContent>
        {NAV_GROUPS.map((group) => (
          <NavGroup key={group.label} group={group} />
        ))}
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" tooltip="Main Register">
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg">
                  <IconBuildingStore className="size-4" />
                </AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate font-medium">Main Register</span>
                <span className="truncate text-xs text-muted-foreground">Store manager</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      {!layout.railOnly && <SidebarRail />}
    </Sidebar>
  );
}

function NavGroup({ group }: { group: NavGroupConfig }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {group.items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                isActive={item.active}
                tooltip={item.title}
                className="data-active:*:[svg]:text-sidebar-primary"
              >
                <item.icon />
                <span>{item.title}</span>
              </SidebarMenuButton>
              {item.badge && <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
