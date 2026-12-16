import { IconLayoutDashboard, IconMapQuestion } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useNavigation } from "@/hooks/use-navigation";

/** Shown inside the shell when the URL matches no route. */
export function NotFoundPage() {
  const { navigate } = useNavigation();

  return (
    <div className="flex min-h-full flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <Empty className="flex-1 border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconMapQuestion />
          </EmptyMedia>
          <EmptyTitle>This page doesn't exist</EmptyTitle>
          <EmptyDescription>It may have moved, or the link is wrong.</EmptyDescription>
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
