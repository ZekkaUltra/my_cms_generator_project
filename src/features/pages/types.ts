import type { Block } from "@/renderer/types";

export interface Page {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published";
  blocks: Block[];
  updatedAt: string;
}
