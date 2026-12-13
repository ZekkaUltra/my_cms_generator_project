import { useState } from "react";
import { SUBDOMAIN_MAX, subdomainFromName } from "./authSchemas";

/** State for the "site name + site address" inputs, used at sign-up and when adding a site. */
export function useSiteFields() {
  const [siteName, setSiteName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  // The address follows the name until the user edits the address themselves.
  const [edited, setEdited] = useState(false);

  return {
    values: { siteName, subdomain },
    onSiteNameChange(value: string) {
      setSiteName(value);
      if (!edited) setSubdomain(subdomainFromName(value));
    },
    onSubdomainChange(value: string) {
      setSubdomain(value.toLowerCase());
      setEdited(true);
    },
    reset() {
      setSiteName("");
      setSubdomain("");
      setEdited(false);
    },
  };
}

type SiteFieldsProps = ReturnType<typeof useSiteFields>;

export function SiteFields({ values, onSiteNameChange, onSubdomainChange }: SiteFieldsProps) {
  return (
    <>
      <label>
        Site name
        <input
          value={values.siteName}
          maxLength={100}
          onChange={(e) => onSiteNameChange(e.target.value)}
          placeholder="Marie’s Bakery"
          required
        />
      </label>
      <label>
        Site address
        <span className="slug-input">
          <span className="muted">/sites/</span>
          <input
            value={values.subdomain}
            maxLength={SUBDOMAIN_MAX}
            onChange={(e) => onSubdomainChange(e.target.value)}
            placeholder="maries-bakery"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </span>
      </label>
    </>
  );
}
