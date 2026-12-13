import { Link, NavLink, Outlet } from "react-router";
import { useAuth } from "@/features/auth/authContext";
import { Button } from "@/shared/ui/Button";

const navItems = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/pages", label: "Pages" },
  { to: "/admin/content-types", label: "Content types" },
  { to: "/admin/entries", label: "Entries" },
  { to: "/admin/media", label: "Media" },
  { to: "/admin/settings", label: "Settings" },
];

/** Layout of the CMS back office (editor). */
export default function AdminLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link to="/admin" className="logo">
          CMS Admin
        </Link>
        <nav>
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-user">
          <span>
            {user?.name} <span className="muted">({user?.role})</span>
          </span>
          <Button variant="secondary" onClick={() => void logout()}>
            Log out
          </Button>
          <Link to="/">View site →</Link>
        </div>
      </aside>
      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
