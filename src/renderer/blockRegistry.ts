import type { ComponentType } from "react";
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
};

/** Human-readable names, useful for the editor's "Add block" menu. */
export const blockLabels: Record<BlockType, string> = {
  hero: "Hero banner",
  text: "Text",
};

/** Starting content when a block is added in the editor. */
export const blockDefaults: { [K in BlockType]: BlockPropsMap[K] } = {
  hero: { title: "New hero banner" },
  text: { content: "Write something here." },
};
