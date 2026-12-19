import { IconFileText } from "@tabler/icons-react";

import { useLayout } from "@/components/appearance/appearance-provider";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";

export function EditorPage() {
  const layout = useLayout();

  return (
    <div className="flex min-h-full flex-col gap-6 p-6">
      <header className="flex flex-wrap items-center gap-3">
        {layout.sidebarToggle && (
          <>
            <SidebarTrigger className="-ml-1.5" />
            <Separator
              orientation="vertical"
              className="data-vertical:h-5 data-vertical:self-center"
            />
          </>
        )}
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold tracking-tight">Editor</h1>
      </header>

      <Empty className="flex-1 border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconFileText />
          </EmptyMedia>
          <EmptyTitle>Nothing here yet</EmptyTitle>
          <EmptyDescription>The editor will live on this page.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  );
}
