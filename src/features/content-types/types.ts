/** The kinds of field a content type can have. */
export const FIELD_TYPES = ["text", "richtext", "number", "boolean", "date", "media"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** Names shown in the admin. */
export const fieldTypeLabels: Record<FieldType, string> = {
  text: "Text",
  richtext: "Long text",
  number: "Number",
  boolean: "Yes / No",
  date: "Date",
  // Until file uploads exist, an image is the address of an image.
  media: "Image URL",
};

/** One field of a content type, e.g. { key: "title", label: "Title", type: "text", required: true }. */
export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
}

/** The shape of a kind of content, e.g. "Article". */
export interface ContentType {
  id: string;
  /** Machine name used in URLs and the API, e.g. "article". Can't change after creation. */
  key: string;
  name: string;
  fields: FieldDefinition[];
  /** How many entries use this type. */
  entryCount: number;
  updatedAt: string;
}

export type EntryData = Record<string, string | number | boolean>;

/** One piece of content of a given type, as the admin sees it. */
export interface Entry {
  id: string;
  /** Key of its content type. */
  type: string;
  status: "draft" | "published";
  data: EntryData;
  updatedAt: string;
  publishedAt: string | null;
}

/** Published entries with the fields needed to display them (public API). */
export interface PublicEntryList {
  contentType: PublicContentType;
  entries: PublicEntry[];
  /** How many published entries the type has in all, for "show more". */
  total: number;
}

/** What is needed to display a type's entries. */
export interface PublicContentType {
  key: string;
  name: string;
  fields: FieldDefinition[];
}

/** One published entry with the fields needed to display it (public API). */
export interface PublicEntryDetail {
  contentType: PublicContentType;
  entry: PublicEntry;
}

/** A published entry, as visitors and other apps see it (public API). */
export interface PublicEntry {
  id: string;
  type: string;
  data: EntryData;
  publishedAt: string;
}
