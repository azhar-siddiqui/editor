import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from "@tanstack/react-router";

import { App } from "@/app";
import { ErrorPage } from "@/components/error-page";
import { pagePath } from "@/components/navigation";
import { NotFoundPage } from "@/components/not-found-page";
import { lastPage } from "@/hooks/use-navigation";

/** The app shell (title bar, nav, scroll region). Pages render in its <Outlet />. */
const rootRoute = createRootRoute({
  component: App,
  notFoundComponent: NotFoundPage,
});

/** `/` opens the page the user had open last time. */
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: pagePath(lastPage()), replace: true });
  },
});

// The dashboard is its own chunk, so startup parses only the shell first. It pulls in recharts
// and d3 (~290 KiB minified).
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: lazyRouteComponent(
    () => import("@/features/dashboard/dashboard-page"),
    "DashboardPage",
  ),
});

const editorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/editor",
  component: lazyRouteComponent(() => import("@/features/editor/editor-page"), "EditorPage"),
});

const routeTree = rootRoute.addChildren([indexRoute, dashboardRoute, editorRoute]);

export const router = createRouter({
  routeTree,
  // Hash URLs (`#/dashboard`) need no server fallback, so reloads work in the Tauri build too.
  history: createHashHistory(),
  defaultPreload: "intent",
  // A page that throws renders this inside the shell instead of blanking the app.
  defaultErrorComponent: ErrorPage,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
