import { Link, Outlet } from "react-router";
import { useAuth } from "@/features/auth/authContext";
import { Button } from "@/shared/ui/Button";

/** Layout of the platform's own pages: landing, log in, register. */
export function PlatformLayout() {
  const { user, isLoading, logout } = useAuth();

  return (
    <div className="public-layout">
      <header className="public-header">
        <Link to="/" className="logo">
          CMS Generator
        </Link>
        {!isLoading && (
          <nav className="header-actions">
            {user ? (
              <>
                <Link to="/admin" className="btn btn-primary">
                  Your sites
                </Link>
                <Button variant="secondary" onClick={() => void logout()}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary">
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Register
                </Link>
              </>
            )}
          </nav>
        )}
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
