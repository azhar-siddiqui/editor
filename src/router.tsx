import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
} from "@tanstack/react-router";

import { App } from "@/app";
import { ErrorPage } from "@/components/error-page";
import { NAV_ITEMS, pagePath, type PageId } from "@/components/navigation";
import { NotFoundPage } from "@/components/not-found-page";
import { PagePlaceholder } from "@/components/page-placeholder";
import { CustomersPage } from "@/features/customers/customers-page";
import { DashboardPage } from "@/features/dashboard/dashboard-page";
import { TasksPage } from "@/features/tasks/tasks-page";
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

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: DashboardPage,
});

const customersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/customers",
  component: CustomersPage,
});

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/tasks",
  component: TasksPage,
});

/** A page that isn't built yet. Replace with a real route as each feature lands. */
function placeholderRoute<const Id extends PageId>(id: Id) {
  const item = NAV_ITEMS.find((navItem) => navItem.id === id)!;
  return createRoute({
    getParentRoute: () => rootRoute,
    path: `/${id}` as const,
    component: () => <PagePlaceholder item={item} />,
  });
}

const routeTree = rootRoute.addChildren([
  indexRoute,
  dashboardRoute,
  placeholderRoute("register"),
  placeholderRoute("orders"),
  customersRoute,
  placeholderRoute("products"),
  placeholderRoute("inventory"),
  placeholderRoute("reports"),
  tasksRoute,
  placeholderRoute("settings"),
]);

export const router = createRouter({
  routeTree,
  // Hash URLs (`#/orders`) need no server fallback, so reloads work in the Tauri build too.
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
