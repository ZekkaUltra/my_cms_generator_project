import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "@/features/auth/authContext";
import { VerifyEmailBanner } from "@/features/auth/VerifyEmailBanner";
import { useCurrentSite } from "@/features/sites/hooks";
import { adminPath, sitePath } from "@/shared/lib/paths";
import { Button } from "@/shared/ui/Button";

const navItems = [
  { path: "", label: "Dashboard", end: true },
  { path: "/pages", label: "Pages" },
  { path: "/content-types", label: "Content types" },
  { path: "/entries", label: "Entries" },
  { path: "/media", label: "Media" },
  { path: "/settings", label: "Settings" },
];

/** Layout of one site's back office (editor). */
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const site = useCurrentSite();

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link to={adminPath(site.subdomain)} className="logo">
          {site.name}
        </Link>
        <Link to="/admin" className="muted small">
          ← All your sites
        </Link>
        <nav>
          {navItems.map((item) => (
            <NavLink key={item.path} to={adminPath(site.subdomain, item.path)} end={item.end}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-user">
          <span>
            {user?.name} <span className="muted">({site.role})</span>
          </span>
          <Link to="/account">Account</Link>
          <Button variant="secondary" onClick={() => void logout()}>
            Log out
          </Button>
          <Link to={sitePath(site.subdomain)}>View site →</Link>
        </div>
      </aside>
      <main className="admin-main">
        <VerifyEmailBanner />
        <Outlet />
      </main>
    </div>
  );
}
