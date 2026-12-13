import type { Block } from "@/renderer/types";

/** A page as visitors see it (public API). */
export interface Page {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published";
  blocks: Block[];
  updatedAt: string;
}

/** A page as editors see it (admin API): the draft plus publishing info. */
export interface AdminPage extends Page {
  publishedAt: string | null;
  /** True when the draft differs from what visitors currently see. */
  hasUnpublishedChanges: boolean;
}
