import type { Page } from "./types";

/** Fake data used until a real backend exists. Delete once `api.ts` calls the API. */
export const mockPages: Page[] = [
  {
    id: "1",
    slug: "home",
    title: "Home",
    status: "published",
    updatedAt: "2026-12-13T10:00:00Z",
    blocks: [
      {
        id: "b1",
        type: "hero",
        props: {
          title: "Welcome to your site",
          subtitle: "This page is rendered from JSON blocks.",
        },
      },
      {
        id: "b2",
        type: "text",
        props: {
          content:
            "Every page is stored as a list of blocks.\n\nThe PageRenderer looks up each block's type in the block registry and renders the matching component.",
        },
      },
    ],
  },
  {
    id: "2",
    slug: "about",
    title: "About",
    status: "published",
    updatedAt: "2026-12-12T15:30:00Z",
    blocks: [
      { id: "b1", type: "hero", props: { title: "About us" } },
      { id: "b2", type: "text", props: { content: "Tell your story here." } },
    ],
  },
  {
    id: "3",
    slug: "draft-page",
    title: "A draft page",
    status: "draft",
    updatedAt: "2026-12-11T09:00:00Z",
    blocks: [{ id: "b1", type: "text", props: { content: "Work in progress." } }],
  },
];
