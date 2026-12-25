import { apiClient, nullIfNotFound } from "@/shared/lib/apiClient";
import type { ContentType, FieldDefinition } from "./types";

const base = (site: string) => `/admin/sites/${encodeURIComponent(site)}/content-types`;
const item = (site: string, key: string) => `${base(site)}?key=${encodeURIComponent(key)}`;

export function fetchContentTypes(site: string): Promise<ContentType[]> {
  return apiClient<ContentType[]>(base(site));
}

/** One content type, or `null` if it doesn't exist. */
export function fetchContentType(site: string, key: string): Promise<ContentType | null> {
  return nullIfNotFound(apiClient<ContentType>(item(site, key)));
}

export interface ContentTypeInput {
  name: string;
  fields: FieldDefinition[];
  listed: boolean;
}

export function createContentType(
  site: string,
  input: ContentTypeInput & { key: string },
): Promise<ContentType> {
  return apiClient<ContentType>(base(site), { method: "POST", body: JSON.stringify(input) });
}

export function updateContentType(
  site: string,
  key: string,
  input: ContentTypeInput,
): Promise<ContentType> {
  return apiClient<ContentType>(item(site, key), { method: "PUT", body: JSON.stringify(input) });
}

export function deleteContentType(site: string, key: string): Promise<void> {
  return apiClient<void>(item(site, key), { method: "DELETE" });
}
