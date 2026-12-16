import { cn } from "cn";

import { AppSidebar } from "@/components/app-sidebar";
import { useLayout } from "@/components/appearance/appearance-provider";
import { TitleBar } from "@/components/title-bar/title-bar";
import { TopNav } from "@/components/top-nav";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { DashboardPage } from "@/features/dashboard/dashboard-page";
import { Dock } from "@/components/dock/dock";
import { useNavigation } from "@/components/navigation-provider";
import { PagePlaceholder } from "@/components/page-placeholder";
import { usePersistedState } from "@/hooks/use-persisted-state";

function App() {
  const layout = useLayout();
  const { current } = useNavigation();
  // Remember expanded/collapsed across reloads.
  const [sidebarOpen, setSidebarOpen] = usePersistedState("pos-sidebar-open", true);

  return (
    <div
      className={cn(
        "flex h-screen flex-col overflow-hidden text-foreground",
        layout.frame === "sidebar" ? "bg-sidebar" : "bg-background",
      )}
    >
      <TitleBar subtitle={current.title} />
      {layout.id === "topnav" && <TopNav />}
      <SidebarProvider
        // Rail layout keeps the sidebar collapsed to icons; others remember the user's choice.
        open={layout.railOnly ? false : sidebarOpen}
        onOpenChange={(open) => !layout.railOnly && setSidebarOpen(open)}
        className="min-h-0 flex-1"
      >
        <AppSidebar />
        <SidebarInset className="min-h-0 overflow-hidden md:peer-data-[variant=inset]:mt-0 md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-sidebar-border">
          <ScrollArea className="min-h-0 flex-1">
            {current.id === "dashboard" ? <DashboardPage /> : <PagePlaceholder item={current} />}
            {/* Room to scroll the last content clear of the floating dock. */}
            {layout.dock && <div aria-hidden className="h-20" />}
          </ScrollArea>
          {layout.dock && <Dock />}
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}

export default App;
