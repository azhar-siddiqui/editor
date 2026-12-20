import { IconAlertTriangle, IconRefresh } from "@tabler/icons-react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect } from "react";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/**
 * Shown inside the shell when a page throws while loading or rendering, so one broken page
 * never takes down the whole app. The title bar and navigation keep working.
 */
export function ErrorPage({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  const retry = () => {
    reset();
    void router.invalidate();
  };

  return (
    <div className="flex min-h-full flex-col gap-6 p-6">
      <h1 className="text-xl font-semibold tracking-tight">Something went wrong</h1>
      <Alert variant="destructive">
        <IconAlertTriangle />
        <AlertTitle>This page couldn't load</AlertTitle>
        <AlertDescription>
          {error instanceof Error ? error.message : "An unexpected error occurred."}
        </AlertDescription>
        <AlertAction>
          <Button variant="outline" size="sm" onClick={retry}>
            <IconRefresh data-icon="inline-start" />
            Try again
          </Button>
        </AlertAction>
      </Alert>
    </div>
  );
}
