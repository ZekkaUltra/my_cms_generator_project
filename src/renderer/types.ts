/**
 * Block definitions: a page is stored as a list of blocks (plain JSON).
 *
 * To add a new block type:
 *   1. Add its props type to `BlockPropsMap` below.
 *   2. Create its component in `renderer/blocks/`.
 *   3. Register it in `renderer/blockRegistry.ts`.
 * TypeScript will tell you if you forget step 3.
 */

export interface HeroProps {
  title: string;
  subtitle?: string;
  imageUrl?: string;
}

export interface TextProps {
  content: string;
}

/** Shows published entries of a content type, e.g. the latest articles. */
export interface EntriesProps {
  /** Key of the content type, e.g. "article". */
  contentType: string;
  /** How many entries to show, newest first. */
  limit: number;
  /** Optional title above the list. */
  heading?: string;
}

/** Maps each block `type` to the props its component receives. */
export interface BlockPropsMap {
  hero: HeroProps;
  text: TextProps;
  entries: EntriesProps;
}

export type BlockType = keyof BlockPropsMap;

/**
 * A block as stored in the CMS, e.g.
 * `{ id: "b1", type: "hero", props: { title: "Welcome" } }`.
 *
 * It is a union, so checking `block.type === "hero"` narrows `block.props`
 * to `HeroProps`.
 */
export type Block = {
  [K in BlockType]: { id: string; type: K; props: BlockPropsMap[K] };
}[BlockType];
