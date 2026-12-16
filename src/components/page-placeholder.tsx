import { IconLayoutDashboard } from "@tabler/icons-react";

import type { NavItem } from "@/components/navigation";
import { useNavigation } from "@/components/navigation-provider";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/** Stand-in for a page that hasn't been built yet. */
export function PagePlaceholder({ item }: { item: NavItem }) {
  const { navigate } = useNavigation();

  return (
    <div className="flex min-h-full flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold tracking-tight">{item.title}</h1>
      <Empty className="flex-1 border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <item.icon />
          </EmptyMedia>
          <EmptyTitle>{item.title} is coming soon</EmptyTitle>
          <EmptyDescription>This screen hasn't been built yet.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button onClick={() => navigate("dashboard")}>
            <IconLayoutDashboard data-icon="inline-start" />
            Back to dashboard
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
