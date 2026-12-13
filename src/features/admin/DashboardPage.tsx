import { Link } from "react-router";
import { useAuth } from "@/features/auth/authContext";

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div>
      <h1>Welcome, {user?.name}</h1>
      <p className="muted">Start by managing your pages.</p>
      <Link to="/admin/pages">Go to pages →</Link>
    </div>
  );
}
