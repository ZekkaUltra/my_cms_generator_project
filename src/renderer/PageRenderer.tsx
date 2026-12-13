import type { ComponentType } from "react";
import { blockRegistry } from "./blockRegistry";
import type { Block } from "./types";

interface PageRendererProps {
  blocks: Block[];
}

/** Turns a list of stored blocks into React components. */
export function PageRenderer({ blocks }: PageRendererProps) {
  return <>{blocks.map(renderBlock)}</>;
}

function renderBlock(block: Block) {
  // Data comes from the server, so an unknown `type` is possible at runtime
  // (e.g. a block type that was removed). Skip it instead of crashing.
  const Component = blockRegistry[block.type] as
    | ComponentType<typeof block.props>
    | undefined;

  if (!Component) {
    if (import.meta.env.DEV) {
      console.warn(`Unknown block type "${block.type}" (id: ${block.id})`);
    }
    return null;
  }

  return <Component key={block.id} {...block.props} />;
}
