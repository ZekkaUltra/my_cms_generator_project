import { Link, NavLink, Outlet } from "react-router";
import { usePublicSite, useSiteParam } from "@/features/sites/hooks";
import { adminPath, collectionPath, sitePath } from "@/shared/lib/paths";
import { NotFound } from "@/shared/ui/NotFound";

/** Layout of a generated public website: its name and menu come from the CMS. */
export function PublicLayout() {
  const subdomain = useSiteParam();
  const { data: site, isPending, isError } = usePublicSite(subdomain);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p>Could not load this site.</p>;
  if (!site) return <NotFound />;

  return (
    <div className="public-layout">
      <header className="public-header">
        <Link to={sitePath(site.subdomain)} className="logo">
          {site.name}
        </Link>
        <nav>
          {site.pages.map((page) => (
            <NavLink key={page.slug} to={sitePath(site.subdomain, page.slug)} end>
              {page.title}
            </NavLink>
          ))}
          {/* Content types with published entries: their pages stay highlighted on an entry too. */}
          {site.collections.map((collection) => (
            <NavLink key={collection.key} to={collectionPath(site.subdomain, collection.key)}>
              {collection.name}
            </NavLink>
          ))}
          <Link to={adminPath(site.subdomain)} className="muted">
            Admin
          </Link>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
