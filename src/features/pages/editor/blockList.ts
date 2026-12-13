import { blockDefaults } from "@/renderer/blockRegistry";
import type { Block, BlockPropsMap, BlockType } from "@/renderer/types";

/**
 * Pure helpers for editing a list of blocks. They never change the array they
 * receive; they return a new one (React state must not be mutated).
 */

/** Moves the block at `index` one step up (-1) or down (+1). */
export function moveBlock(blocks: Block[], index: number, direction: -1 | 1): Block[] {
  const target = index + direction;
  if (index < 0 || index >= blocks.length || target < 0 || target >= blocks.length) {
    return blocks;
  }
  const next = [...blocks];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function removeBlock(blocks: Block[], index: number): Block[] {
  return blocks.filter((_, i) => i !== index);
}

/** Replaces the props of the block at `index`, keeping its id and type. */
export function updateBlockProps<K extends BlockType>(
  blocks: Block[],
  index: number,
  props: BlockPropsMap[K],
): Block[] {
  return blocks.map((block, i) => (i === index ? ({ ...block, props } as Block) : block));
}

/** Appends a new block of `type` with its default content and a unique id. */
export function addBlock(
  blocks: Block[],
  type: BlockType,
  id: string = crypto.randomUUID(),
): Block[] {
  return [...blocks, { id, type, props: { ...blockDefaults[type] } } as Block];
}
