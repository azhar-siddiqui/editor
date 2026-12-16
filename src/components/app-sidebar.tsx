import { useLayout } from "@/components/appearance/appearance-provider";
import { NAV_GROUPS, type NavGroup as NavGroupConfig } from "@/components/navigation";
import { useNavigation } from "@/components/navigation-provider";
import { RegisterSwitcher } from "@/components/sidebar/register-switcher";
import { ShiftCard } from "@/components/sidebar/shift-card";
import { UserMenu } from "@/components/sidebar/user-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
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
      <SidebarHeader>
        <RegisterSwitcher />
      </SidebarHeader>

      <SidebarContent className="gap-1">
        {NAV_GROUPS.map((group) => (
          <NavGroup key={group.label} group={group} />
        ))}
      </SidebarContent>

      <SidebarFooter className="gap-2">
        <ShiftCard />
        <UserMenu />
      </SidebarFooter>

      {!layout.railOnly && <SidebarRail />}
    </Sidebar>
  );
}

function NavGroup({ group }: { group: NavGroupConfig }) {
  const { page, navigate } = useNavigation();

  return (
    <SidebarGroup className="py-1">
      <SidebarGroupLabel className="text-xs font-semibold tracking-wider text-muted-foreground/70 uppercase">
        {group.label}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {group.items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                isActive={item.id === page}
                tooltip={item.title}
                aria-current={item.id === page ? "page" : undefined}
                onClick={() => navigate(item.id)}
                className="text-sidebar-foreground/75 hover:text-sidebar-foreground data-active:text-sidebar-accent-foreground data-active:*:[svg]:text-sidebar-primary"
              >
                <item.icon />
                <span>{item.title}</span>
              </SidebarMenuButton>
              {item.badge && (
                <SidebarMenuBadge className="rounded-full bg-sidebar-primary px-1.5 text-sidebar-primary-foreground peer-hover/menu-button:text-sidebar-primary-foreground peer-data-active/menu-button:text-sidebar-primary-foreground">
                  {item.badge}
                </SidebarMenuBadge>
              )}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
