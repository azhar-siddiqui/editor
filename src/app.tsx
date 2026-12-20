import { Outlet } from "@tanstack/react-router";
import { cn } from "cn";

import { AppSidebar } from "@/components/app-sidebar";
import { useLayout } from "@/components/appearance/appearance-provider";
import { TitleBar } from "@/components/title-bar/title-bar";
import { TopNav } from "@/components/top-nav";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Dock } from "@/components/dock/dock";
import { DocumentName } from "@/features/editor/document-name";
import { useNavigation, useNavigationShortcuts } from "@/hooks/use-navigation";
import { usePersistedState } from "@/hooks/use-persisted-state";

/** The app shell. The router renders it as the root route; pages fill the <Outlet />. */
export function App() {
  const layout = useLayout();
  const { current } = useNavigation();
  useNavigationShortcuts();
  // Remember expanded/collapsed across reloads.
  const [sidebarOpen, setSidebarOpen] = usePersistedState("editor-sidebar-open", true);
  const fullWindow = current?.fullWindow ?? false;
  const dock = layout.dock && !fullWindow;

  return (
    <div
      className={cn(
        "flex h-screen flex-col overflow-hidden text-foreground",
        layout.frame === "sidebar" && !fullWindow ? "bg-sidebar" : "bg-background",
      )}
    >
      {/* The Editor page shows the document's name, which can be renamed in place. */}
      <TitleBar subtitle={current?.title === "Editor" ? <DocumentName /> : current?.title} />
      {layout.id === "topnav" && !fullWindow && <TopNav />}
      <SidebarProvider
        // Rail layout keeps the sidebar collapsed to icons; others remember the user's choice.
        open={layout.railOnly ? false : sidebarOpen}
        onOpenChange={(open) => !layout.railOnly && setSidebarOpen(open)}
        className="min-h-0 flex-1"
      >
        {!fullWindow && <AppSidebar />}
        <SidebarInset className="min-h-0 overflow-hidden md:peer-data-[variant=inset]:mt-0 md:peer-data-[variant=inset]:ring-1 md:peer-data-[variant=inset]:ring-sidebar-border">
          <ScrollArea className="min-h-0 flex-1">
            <Outlet />
            {/* Room to scroll the last content clear of the floating dock. */}
            {dock && <div aria-hidden className="h-20" />}
          </ScrollArea>
          {dock && <Dock />}
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}
