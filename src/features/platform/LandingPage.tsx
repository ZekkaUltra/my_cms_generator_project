import { Link } from "react-router";
import { useAuth } from "@/features/auth/authContext";
import { sitePath } from "@/shared/lib/paths";

/** The platform's home page. */
export function LandingPage() {
  const { user } = useAuth();

  return (
    <section className="landing">
      <h1>Build your website in minutes</h1>
      <p className="muted">
        Create an account, get your own site, and edit its pages with blocks. Publish when
        you’re ready.
      </p>
      <div className="landing-actions">
        {user ? (
          <Link to="/admin" className="btn btn-primary">
            Go to your sites
          </Link>
        ) : (
          <>
            <Link to="/register" className="btn btn-primary">
              Register
            </Link>
            <Link to="/login" className="btn btn-secondary">
              Log in
            </Link>
          </>
        )}
      </div>
      <p>
        <Link to={sitePath("demo")}>See an example site →</Link>
      </p>
    </section>
  );
}
