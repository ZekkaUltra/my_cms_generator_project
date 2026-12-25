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

/** One published version of a page, as listed in its history. */
export interface PageRevisionSummary {
  id: string;
  title: string;
  /** When this version was published. */
  createdAt: string;
  /** Name of who published it, or null if that account no longer exists. */
  createdBy: string | null;
  /** True for the version visitors currently see. */
  isLive: boolean;
}

/** A published version with its content. */
export interface PageRevision extends PageRevisionSummary {
  blocks: Block[];
}
