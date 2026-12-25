import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "./apiClient";

const fetchMock = vi.fn<typeof fetch>();

/** Headers that the last `fetch` call was made with. */
function sentHeaders() {
  return new Headers(fetchMock.mock.lastCall![1]!.headers);
}

beforeEach(() => {
  localStorage.clear();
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

it("adds the saved token, unless the caller sets Authorization", async () => {
  localStorage.setItem("token", "abc");

  await apiClient("/pages");
  expect(sentHeaders().get("Authorization")).toBe("Bearer abc");

  await apiClient("/pages", { headers: { Authorization: "Bearer other" } });
  expect(sentHeaders().get("Authorization")).toBe("Bearer other");
});
