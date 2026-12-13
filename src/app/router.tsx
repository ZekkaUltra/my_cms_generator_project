import type { ComponentType } from "react";
import { createBrowserRouter, Outlet } from "react-router";
import { LoginPage } from "@/features/auth/LoginPage";
import { RequireAuth } from "@/features/auth/RequireAuth";
import { PublicPage } from "@/features/pages/components/PublicPage";
import { PublicLayout } from "@/layouts/PublicLayout";
import { NotFound } from "@/shared/ui/NotFound";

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
  // ── Admin (back office) ────────────────────────────────────────────────
  {
    path: "/admin",
    element: (
      <RequireAuth>
        <Outlet />
      </RequireAuth>
    ),
    HydrateFallback: Loading,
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
          {
            path: "entries",
            lazy: lazyScreen(() => import("@/features/entries/EntriesPage")),
          },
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

  { path: "/login", Component: LoginPage },

  // ── Public site (generated from CMS content) ───────────────────────────
  {
    path: "/",
    Component: PublicLayout,
    children: [
      { index: true, Component: PublicPage },
      { path: ":slug", Component: PublicPage },
      { path: "*", Component: NotFound },
    ],
  },
]);
