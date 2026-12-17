// SPEC-036 routes (TanStack Router, code-based). Public pages sit at the root; everything behind
// sign-in sits under the `portal` layout (AuthGate + AppShell).

import type { QueryClient } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, createRoute, createRouter, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { ConfigGate } from "@/components/ConfigGate";
import { SplashScreen } from "@/components/SplashScreen";
import { DashboardPage } from "@/pages/DashboardPage";
import { LoginPage } from "@/pages/LoginPage";
import { NoAccessPage } from "@/pages/NoAccessPage";
import { NotBuiltPage } from "@/pages/NotBuiltPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PlatformPage } from "@/pages/PlatformPage";
import { ProcedureDetailPage } from "@/pages/ProcedureDetailPage";
import { RoutineDetailPage } from "@/pages/RoutineDetailPage";
import { TaskDetailPage } from "@/pages/TaskDetailPage";
import { ActivityTrailPage } from "@/pages/ActivityTrailPage";
import { CompanyContactsPage } from "@/pages/CompanyContactsPage";
import { MonitoringPage } from "@/pages/MonitoringPage";
import { ConfigurationPage } from "@/pages/ConfigurationPage";
import { ModulePage } from "@/pages/ModulePage";
import { TenantDetailPage } from "@/pages/TenantDetailPage";
import { TenantsPage } from "@/pages/TenantsPage";
import { SignInProblemPage } from "@/pages/SignInProblemPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { DraftsPage } from "@/pages/DraftsPage";
import { PendingApprovalsPage } from "@/pages/PendingApprovalsPage";
import { SignedOutPage } from "@/pages/SignedOutPage";
import { UsersPage } from "@/pages/UsersPage";
import { BillingPage } from "@/pages/BillingPage";
import { AcceptInvitationPage } from "@/pages/AcceptInvitationPage";

interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <SplashScreen>
      <ConfigGate>
        <Outlet />
      </ConfigGate>
    </SplashScreen>
  ),
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});

const loginRoute = createRoute({ getParentRoute: () => rootRoute, path: "/login", component: LoginPage });

const signInProblemRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/sign-in-problem",
  validateSearch: (search: Record<string, unknown>): { code?: string } =>
    typeof search.code === "string" ? { code: search.code } : {},
  component: function SignInProblemRoute() {
    const { code } = signInProblemRoute.useSearch();
    return <SignInProblemPage code={code} />;
  },
});

const signedOutRoute = createRoute({ getParentRoute: () => rootRoute, path: "/signed-out", component: SignedOutPage });

const noAccessRoute = createRoute({ getParentRoute: () => rootRoute, path: "/no-access", component: NoAccessPage });

const acceptInvitationRoute = createRoute({ getParentRoute: () => rootRoute, path: "/accept-invitation", component: AcceptInvitationPage });

const portalRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "portal",
  component: () => (
    <AuthGate>
      <AppShell>
        <Outlet />
      </AppShell>
    </AuthGate>
  ),
});

const dashboardRoute = createRoute({ getParentRoute: () => portalRoute, path: "/dashboard", component: DashboardPage });

// ADR-012 §7: the Super Admin's home (platform administration, no customer data).
const platformRoute = createRoute({ getParentRoute: () => portalRoute, path: "/platform", component: PlatformPage });

// SPEC-038: the Super Admin's tenants, and the Org Admin's monitoring, trail and contacts.
const tenantsRoute = createRoute({ getParentRoute: () => portalRoute, path: "/tenants", component: TenantsPage });
const tenantDetailRoute = createRoute({
  getParentRoute: () => portalRoute,
  path: "/tenants/$orgId",
  component: function TenantDetailRoute() {
    const { orgId } = tenantDetailRoute.useParams();
    return <TenantDetailPage orgId={orgId} />;
  },
});
const monitoringRoute = createRoute({ getParentRoute: () => portalRoute, path: "/monitoring", component: MonitoringPage });
const trailRoute = createRoute({ getParentRoute: () => portalRoute, path: "/activity-trail", component: ActivityTrailPage });
const contactsRoute = createRoute({ getParentRoute: () => portalRoute, path: "/company-contacts", component: CompanyContactsPage });

// SPEC-039: one page per Work module, named by the tenant, and the Org Admin's configuration.
const moduleRoute = createRoute({
  getParentRoute: () => portalRoute,
  path: "/work/$module",
  component: function ModuleRoute() {
    const { module } = moduleRoute.useParams();
    return <ModulePage key={module} slug={module} />;
  },
});
const procedureDetailRoute = createRoute({
  getParentRoute: () => portalRoute,
  path: "/work/procedures/$id",
  component: function ProcedureDetailRoute() {
    const { id } = procedureDetailRoute.useParams();
    return <ProcedureDetailPage id={id} />;
  },
});
const routineDetailRoute = createRoute({
  getParentRoute: () => portalRoute,
  path: "/work/routines/$id",
  component: function RoutineDetailRoute() {
    const { id } = routineDetailRoute.useParams();
    return <RoutineDetailPage id={id} />;
  },
});
const activityDetailRoute = createRoute({
  getParentRoute: () => portalRoute,
  path: "/work/activities/$id",
  component: function ActivityDetailRoute() {
    const { id } = activityDetailRoute.useParams();
    return <TaskDetailPage id={id} />;
  },
});
const taskDetailRoute = createRoute({
  getParentRoute: () => portalRoute,
  path: "/work/tasks/$id",
  component: function TaskDetailRoute() {
    const { id } = taskDetailRoute.useParams();
    return <TaskDetailPage id={id} />;
  },
});
const configurationRoute = createRoute({ getParentRoute: () => portalRoute, path: "/configuration", component: ConfigurationPage });
const settingsRoute = createRoute({ getParentRoute: () => portalRoute, path: "/settings", component: SettingsPage });
const draftsRoute = createRoute({ getParentRoute: () => portalRoute, path: "/drafts", component: DraftsPage });
const pendingApprovalsRoute = createRoute({ getParentRoute: () => portalRoute, path: "/pending-approvals", component: PendingApprovalsPage });
const usersRoute = createRoute({ getParentRoute: () => portalRoute, path: "/users", component: UsersPage });
const billingRoute = createRoute({ getParentRoute: () => portalRoute, path: "/billing", component: BillingPage });

const notBuiltRoute = createRoute({
  getParentRoute: () => portalRoute,
  path: "/not-built/$section",
  component: function NotBuiltRoute() {
    const { section } = notBuiltRoute.useParams();
    return <NotBuiltPage section={section} />;
  },
});

// Unknown paths render inside the shell when signed in (the gate still applies).
const notFoundRoute = createRoute({ getParentRoute: () => portalRoute, path: "$", component: NotFoundPage });

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  signInProblemRoute,
  signedOutRoute,
  noAccessRoute,
  acceptInvitationRoute,
  portalRoute.addChildren([
    dashboardRoute,
    platformRoute,
    tenantsRoute,
    tenantDetailRoute,
    monitoringRoute,
    trailRoute,
    contactsRoute,
    procedureDetailRoute,
    routineDetailRoute,
    activityDetailRoute,
    taskDetailRoute,
    moduleRoute,
    configurationRoute,
    settingsRoute,
    draftsRoute,
    pendingApprovalsRoute,
    usersRoute,
    billingRoute,
    notBuiltRoute,
    notFoundRoute,
  ]),
]);

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({ routeTree, context: { queryClient }, defaultPreload: "intent" });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
