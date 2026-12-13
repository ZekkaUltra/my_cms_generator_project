import { describe, expect, it } from "vitest";
import type { Block } from "@/renderer/types";
import { addBlock, moveBlock, removeBlock, updateBlockProps } from "./blockList";

const blocks: Block[] = [
  { id: "a", type: "hero", props: { title: "A" } },
  { id: "b", type: "text", props: { content: "B" } },
  { id: "c", type: "text", props: { content: "C" } },
];
const ids = (list: Block[]) => list.map((b) => b.id).join("");

describe("block list helpers", () => {
  it("moves blocks up and down", () => {
    expect(ids(moveBlock(blocks, 1, -1))).toBe("bac");
    expect(ids(moveBlock(blocks, 1, 1))).toBe("acb");
  });

  it("ignores moves past either end", () => {
    expect(moveBlock(blocks, 0, -1)).toBe(blocks);
    expect(moveBlock(blocks, 2, 1)).toBe(blocks);
  });

  it("removes a block", () => {
    expect(ids(removeBlock(blocks, 1))).toBe("ac");
  });

  it("updates props without touching id, type or other blocks", () => {
    const next = updateBlockProps(blocks, 1, { content: "new" });
    expect(next[1]).toEqual({ id: "b", type: "text", props: { content: "new" } });
    expect(next[0]).toBe(blocks[0]);
  });

  it("adds a block with default content", () => {
    const next = addBlock(blocks, "hero", "d");
    expect(next).toHaveLength(4);
    expect(next[3]).toEqual({ id: "d", type: "hero", props: { title: "New hero banner" } });
  });

  it("never mutates the original array", () => {
    const copy = structuredClone(blocks);
    moveBlock(blocks, 0, 1);
    removeBlock(blocks, 0);
    updateBlockProps(blocks, 0, { title: "x" });
    addBlock(blocks, "text");
    expect(blocks).toEqual(copy);
  });
});
