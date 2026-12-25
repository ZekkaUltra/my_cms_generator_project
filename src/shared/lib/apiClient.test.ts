import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "./apiClient";

const fetchMock = vi.fn<typeof fetch>();

/** Headers that the last `fetch` call was made with. */
function sentHeaders() {
  return new Headers(fetchMock.mock.lastCall![1]!.headers);
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response("{}"));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps headers passed as a Headers instance", async () => {
  await apiClient("/pages", { headers: new Headers({ "X-Request-Id": "42" }) });

  expect(sentHeaders().get("X-Request-Id")).toBe("42");
  expect(sentHeaders().get("Content-Type")).toBe("application/json");
});

it("lets the caller replace the default Content-Type", async () => {
  await apiClient("/upload", { headers: { "Content-Type": "text/plain" } });

  expect(sentHeaders().get("Content-Type")).toBe("text/plain");
});
