import type { ComponentType } from "react";
import { createBrowserRouter, Outlet } from "react-router";
import { AccountPage } from "@/features/auth/AccountPage";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { RequireAuth, RequireSiteAccess } from "@/features/auth/RequireAuth";
import { ResetPasswordPage } from "@/features/auth/ResetPasswordPage";
import { VerifyEmailPage } from "@/features/auth/VerifyEmailPage";
import { PublicPage } from "@/features/pages/components/PublicPage";
import { PublicEntryPage } from "@/features/entries/PublicEntryPage";
import { LandingPage } from "@/features/platform/LandingPage";
import { PlatformLayout } from "@/layouts/PlatformLayout";
import { PublicLayout } from "@/layouts/PublicLayout";
import { NotFound } from "@/shared/ui/NotFound";
import { RouteError } from "@/shared/ui/RouteError";

/**
 * Loads a screen only when its route is visited (code splitting), so people
 * browsing the public site never download the admin code.
 */
function lazyScreen(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default });
}

function Loading() {
  return <p className="muted">Loading…</p>;
}

export const router = createBrowserRouter([
  // ── Platform: landing page, sign-up, log in ────────────────────────────
  {
    path: "/",
    Component: PlatformLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true, Component: LandingPage },
      { path: "login", Component: LoginPage },
      { path: "register", Component: RegisterPage },
      { path: "forgot-password", Component: ForgotPasswordPage },
      { path: "reset-password", Component: ResetPasswordPage },
      { path: "verify-email", Component: VerifyEmailPage },
      {
        path: "account",
        element: (
          <RequireAuth>
            <AccountPage />
          </RequireAuth>
        ),
      },
    ],
  },

  // ── Admin (back office) ────────────────────────────────────────────────
  {
    path: "/admin",
    element: (
      <RequireAuth>
        <Outlet />
      </RequireAuth>
    ),
    HydrateFallback: Loading,
    ErrorBoundary: RouteError,
    children: [
      // The sites the user belongs to.
      { index: true, lazy: lazyScreen(() => import("@/features/sites/SitesPage")) },
      // One site's admin.
      {
        path: ":site",
        element: (
          <RequireSiteAccess>
            <Outlet />
          </RequireSiteAccess>
        ),
        children: [
          {
            lazy: lazyScreen(() => import("@/layouts/AdminLayout")),
            children: [
              {
                index: true,
                lazy: lazyScreen(() => import("@/features/admin/DashboardPage")),
              },
              {
                path: "pages",
                lazy: lazyScreen(
                  () => import("@/features/pages/components/PagesListPage"),
                ),
              },
              {
                path: "pages/:slug",
                lazy: lazyScreen(
                  () => import("@/features/pages/components/PageEditorPage"),
                ),
              },
              {
                path: "content-types",
                lazy: lazyScreen(
                  () => import("@/features/content-types/ContentTypesPage"),
                ),
              },
              { path: "content-types/new", lazy: lazyScreen(
                  () => import("@/features/content-types/ContentTypeEditorPage"),
                ) },
              { path: "content-types/:key", lazy: lazyScreen(
                  () => import("@/features/content-types/ContentTypeEditorPage"),
                ) },
              { path: "entries", lazy: lazyScreen(() => import("@/features/entries/EntriesPage")) },
              { path: "entries/:type", lazy: lazyScreen(() => import("@/features/entries/EntriesPage")) },
              { path: "entries/:type/new", lazy: lazyScreen(() => import("@/features/entries/EntryEditorPage")) },
              { path: "entries/:type/:id", lazy: lazyScreen(() => import("@/features/entries/EntryEditorPage")) },
              {
                path: "media",
                lazy: lazyScreen(() => import("@/features/media/MediaPage")),
              },
              {
                path: "settings",
                lazy: lazyScreen(() => import("@/features/settings/SettingsPage")),
              },
              { path: "*", Component: NotFound },
            ],
          },
        ],
      },
    ],
  },

  // ── Public sites (generated from CMS content) ──────────────────────────
  {
    path: "/sites/:site",
    Component: PublicLayout,
    ErrorBoundary: RouteError,
    children: [
      { index: true, Component: PublicPage },
      { path: ":slug", Component: PublicPage },
      // One entry of a content type, e.g. /sites/bakery/recipe/<id>.
      { path: ":type/:id", Component: PublicEntryPage },
      { path: "*", Component: NotFound },
    ],
  },

  { path: "*", Component: NotFound },
]);
