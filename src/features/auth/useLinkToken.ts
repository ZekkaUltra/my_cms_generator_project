import { useState } from "react";

/**
 * The token of an emailed link, read once from the part of the URL after "#"
 * (e.g. /reset-password#token=abc). Browsers never send that part to a
 * server, so tokens stay out of access logs. The token is then removed from
 * the address bar, so it isn't left in the history or copied by accident.
 */
export function useLinkToken(): string | null {
  const [token] = useState(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    return value;
  });
  return token;
}
