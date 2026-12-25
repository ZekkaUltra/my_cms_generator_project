import type { ComponentType } from "react";
import { EntryList } from "./blocks/EntryList";
import { Hero } from "./blocks/Hero";
import { TextBlock } from "./blocks/TextBlock";
import type { BlockPropsMap, BlockType } from "./types";

/**
 * Maps a block `type` (as stored in the CMS) to the React component that
 * renders it. The type annotation forces every block type to be registered.
 *
 * The editor can also use this list to show which blocks can be added.
 */
export const blockRegistry: {
  [K in BlockType]: ComponentType<BlockPropsMap[K]>;
} = {
  hero: Hero,
  text: TextBlock,
  entries: EntryList,
};

/** Human-readable names, useful for the editor's "Add block" menu. */
export const blockLabels: Record<BlockType, string> = {
  hero: "Hero banner",
  text: "Text",
  entries: "List of entries",
};

/** Starting content when a block is added in the editor. */
export const blockDefaults: { [K in BlockType]: BlockPropsMap[K] } = {
  hero: { title: "New hero banner" },
  text: { content: "Write something here." },
  // No content type yet: the editor asks to choose one before saving.
  entries: { contentType: "", limit: 5 },
};
