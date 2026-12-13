import { Link } from "react-router";
import { useAuth } from "@/features/auth/authContext";
import { useCurrentSite } from "@/features/sites/hooks";
import { adminPath } from "@/shared/lib/paths";

export default function DashboardPage() {
  const { user } = useAuth();
  const site = useCurrentSite();

  return (
    <div>
      <h1>Welcome, {user?.name}</h1>
      <p className="muted">Start by managing the pages of {site.name}.</p>
      <Link to={adminPath(site.subdomain, "/pages")}>Go to pages →</Link>
    </div>
  );
}
