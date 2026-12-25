import { useEffect } from "react";
import { useRouteError } from "react-router";

/**
 * Shown by the router when a screen crashes or fails to load, instead of a
 * blank page. Uses a plain link so "Back to home" does a full reload.
 */
export function RouteError() {
  const error = useRouteError();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="not-found" role="alert">
      <h1>Something went wrong</h1>
      <p className="muted">Try reloading the page.</p>
      <a href="/">Back to home</a>
    </div>
  );
}
