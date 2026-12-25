import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicEntryList } from "@/features/content-types/types";
import { EntryList } from "./EntryList";

afterEach(() => vi.unstubAllGlobals());

const list: PublicEntryList = {
  contentType: {
    key: "recipe",
    name: "Recipe",
    fields: [
      { key: "title", label: "Title", type: "text", required: true },
      { key: "photo", label: "Photo", type: "media", required: false },
      { key: "steps", label: "Steps", type: "richtext", required: false },
      { key: "minutes", label: "Cooking time", type: "number", required: false },
      { key: "vegetarian", label: "Vegetarian", type: "boolean", required: false },
      { key: "created", label: "Created", type: "date", required: false },
    ],
  },
  entries: [
    {
      id: "1",
      type: "recipe",
      publishedAt: "2026-12-25T00:00:00.000Z",
      data: {
        title: "Ratatouille",
        photo: "https://images.example/r.jpg",
        steps: "Cut <b>everything</b>.\n\nBake.",
        minutes: 45,
        vegetarian: true,
        created: "2026-12-24",
      },
    },
    // Stored before validation existed, or changed by hand: must not be trusted.
    { id: "2", type: "recipe", publishedAt: "2026-12-24T00:00:00.000Z", data: { photo: "javascript:alert(1)" } },
  ],
  total: 2,
};

function stubApi(status: number, body: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** Renders the block on /sites/demo, like a public page. */
function renderBlock(props: { contentType: string; limit: number; heading?: string }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [{ path: "/sites/:site", element: <EntryList {...props} /> }],
    { initialEntries: ["/sites/demo"] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("EntryList", () => {
  it("asks the public API for the site's published entries", async () => {
    const fetchMock = stubApi(200, list);
    renderBlock({ contentType: "recipe", limit: 3, heading: "Our recipes" });

    await screen.findByRole("heading", { name: "Ratatouille" });
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "/api/sites/demo/entries?type=recipe&limit=3&offset=0&include=fields",
    );
    expect(screen.getByRole("heading", { name: "Our recipes" })).toBeInTheDocument();
  });

  it("shows each field according to its type", async () => {
    stubApi(200, list);
    const { container } = renderBlock({ contentType: "recipe", limit: 3 });

    await screen.findByRole("heading", { name: "Ratatouille" });
    // Long text, with HTML shown as text rather than run.
    expect(screen.getByText(/Cut <b>everything<\/b>\./)).toBeInTheDocument();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText("45")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(screen.getByText("December 24, 2026")).toBeInTheDocument();
    expect(container.querySelector('img[src="https://images.example/r.jpg"]')).not.toBeNull();
  });

  it("never renders an unsafe image address, and titles an entry without one", async () => {
    stubApi(200, list);
    const { container } = renderBlock({ contentType: "recipe", limit: 3 });

    await screen.findByRole("heading", { name: "Untitled" });
    expect(container.querySelectorAll("img")).toHaveLength(1);
  });

  it("links each entry to its own page", async () => {
    stubApi(200, list);
    renderBlock({ contentType: "recipe", limit: 3 });

    const title = await screen.findByRole("link", { name: "Ratatouille" });
    expect(title).toHaveAttribute("href", "/sites/demo/recipe/1");
    expect(screen.getByRole("link", { name: "Read more: Ratatouille" })).toHaveAttribute(
      "href",
      "/sites/demo/recipe/1",
    );
  });

  it("shortens long text in the list", async () => {
    const long = "word ".repeat(100).trim();
    stubApi(200, {
      ...list,
      entries: [{ ...list.entries[0], data: { title: "Long one", steps: long } }],
      total: 1,
    });
    renderBlock({ contentType: "recipe", limit: 3 });

    await screen.findByRole("heading", { name: "Long one" });
    const text = screen.getByText(/^word word/).textContent ?? "";
    expect(text.endsWith("…")).toBe(true);
    expect(text.length).toBeLessThan(long.length);
  });

  it("offers to show more while entries remain, and loads the next ones", async () => {
    const page = (ids: string[]) => ({
      ...list,
      entries: ids.map((id) => ({ ...list.entries[0], id, data: { title: `Recipe ${id}` } })),
      total: 3,
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify(page(["a", "b"])), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(page(["c"])), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    renderBlock({ contentType: "recipe", limit: 2 });

    const more = await screen.findByRole("button", { name: "Show more" });
    more.click();

    await screen.findByRole("heading", { name: "Recipe c" });
    expect(String(fetchMock.mock.calls[1][0])).toContain("offset=2");
    expect(screen.getByRole("heading", { name: "Recipe a" })).toBeInTheDocument();
    // Everything is loaded: nothing more to offer.
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("says so when nothing is published", async () => {
    stubApi(200, { ...list, entries: [], total: 0 });
    renderBlock({ contentType: "recipe", limit: 3 });
    expect(await screen.findByText("Nothing published here yet.")).toBeInTheDocument();
  });

  it("shows nothing when the content type no longer exists", async () => {
    stubApi(404, { error: "Content type not found" });
    const { container } = renderBlock({ contentType: "gone", limit: 3, heading: "Old list" });
    await vi.waitFor(() => expect(container.querySelector(".block-entries")).toBeNull());
    expect(screen.queryByText("Old list")).toBeNull();
  });

  it("loads nothing until a content type and a valid number are chosen", () => {
    const fetchMock = stubApi(200, list);
    renderBlock({ contentType: "", limit: 5 });
    expect(screen.getByText(/Choose a content type/)).toBeInTheDocument();
    renderBlock({ contentType: "recipe", limit: Number.NaN });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
