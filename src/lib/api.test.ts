import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  eventSearchParams,
  getCategories,
  getEventBySlug,
  getEvents,
  getFacets,
  getMapEvents,
  reportEvent,
  submitFeedback,
} from "@/lib/api";

const headersMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: headersMock }));

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body, text: async () => JSON.stringify(body) } as Response;
}

describe("getEvents revalidate", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("defaults to 60s and honours an override", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ items: [], nextCursor: null, hasNext: false }));
    vi.stubGlobal("fetch", fetchMock);
    await getEvents();
    await getEvents({ revalidate: 3600 });
    const calls = fetchMock.mock.calls as unknown as [string, { next: { revalidate: number } }][];
    expect(calls.map((c) => c[1].next.revalidate)).toEqual([60, 3600]);
  });
});

describe("eventSearchParams", () => {
  it("omits an all-period default and serializes active filters", () => {
    const params = eventSearchParams({ query: "  jazz  ", category: "Concert", pricing: "FREE", cursor: "next", limit: 18 });
    expect(params.get("period")).toBeNull(); expect(params.get("query")).toBe("jazz");
    expect(params.get("category")).toBe("Concert"); expect(params.get("pricing")).toBe("FREE"); expect(params.get("cursor")).toBe("next");
  });
  it("keeps a period and drops the ALL pricing sentinel", () => {
    const params = eventSearchParams({ period: "TODAY", pricing: "ALL" });
    expect(params.get("period")).toBe("TODAY"); expect(params.get("pricing")).toBeNull(); expect(params.get("limit")).toBe("12");
  });
  it("appends repeated category/arrondissement params and a specific date", () => {
    const params = eventSearchParams({ date: "2026-08-25", categories: ["Concerts", "Expositions"], arrondissements: ["1", "OUTSIDE_PARIS"], pricing: "PAID" });
    expect(params.get("date")).toBe("2026-08-25");
    expect(params.getAll("categories")).toEqual(["Concerts", "Expositions"]);
    expect(params.getAll("arrondissements")).toEqual(["1", "OUTSIDE_PARIS"]);
    expect(params.get("pricing")).toBe("PAID");
  });
});

describe("catalog fetch helpers", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("parses a validated page and defaults the map limit to 100", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(jsonResponse({ items: [], nextCursor: null, hasNext: false }));
    await expect(getMapEvents()).resolves.toEqual({ items: [], nextCursor: null, hasNext: false });
    expect(fetchMock.mock.calls[0][0]).toContain("limit=100");
  });
  it("returns the categories array", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(["Concert", "Expo"]));
    await expect(getCategories()).resolves.toEqual(["Concert", "Expo"]);
  });
  it("parses validated facet counts and targets the facets endpoint", async () => {
    const fetchMock = vi.mocked(fetch);
    const facets = { categories: [{ value: "Concerts", count: 3 }], arrondissements: [{ value: "1", count: 2 }] };
    fetchMock.mockResolvedValue(jsonResponse(facets));
    await expect(getFacets({ categories: ["Concerts"] })).resolves.toEqual(facets);
    expect(fetchMock.mock.calls[0][0]).toContain("/api/v1/events/facets");
    expect(fetchMock.mock.calls[0][0]).toContain("categories=Concerts");
  });
  it("throws ApiError on a non-ok response, tagged with the status", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({}, false, 503));
    await expect(getEvents({ query: "x" })).rejects.toBeInstanceOf(ApiError);
    await expect(getEventBySlug("fête de la musique")).rejects.toMatchObject({ status: 503 });
  });
});

describe("BFF post helpers", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("posts feedback to the same-origin BFF route", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(jsonResponse({ id: "1", status: "RECEIVED" }));
    await expect(submitFeedback({ type: "BUG", message: "hi" })).resolves.toEqual({ id: "1", status: "RECEIVED" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/feedback");
  });
  it("throws ApiError when a report is rejected", async () => {
    vi.mocked(fetch).mockResolvedValue(jsonResponse({}, false, 400));
    await expect(reportEvent("some-slug", { type: "WRONG_INFO" })).rejects.toBeInstanceOf(ApiError);
  });
});

describe("server fetch client ip", () => {
  const fetchMock = vi.fn(async () => jsonResponse({ items: [], nextCursor: null, hasNext: false }));
  const sent = () => (fetchMock.mock.calls as unknown as [string, { headers: Record<string, string> }][])[0][1].headers;
  beforeEach(() => { fetchMock.mockClear(); vi.stubGlobal("fetch", fetchMock); });
  afterEach(() => { vi.unstubAllGlobals(); headersMock.mockReset(); });

  it("forwardsXForwardedFor", async () => {
    headersMock.mockResolvedValue(new Headers({ "x-forwarded-for": "1.2.3.4" }));
    await getEvents();
    expect(sent()["x-forwarded-for"]).toBe("1.2.3.4");
  });
  it("omitsHeaderWhenAbsent", async () => {
    headersMock.mockResolvedValue(new Headers());
    await getEvents();
    expect(sent()).not.toHaveProperty("x-forwarded-for");
  });
  it("omitsHeaderOutsideARequest", async () => {
    headersMock.mockRejectedValue(new Error("headers was called outside a request scope"));
    await getEvents();
    expect(sent()).not.toHaveProperty("x-forwarded-for");
  });
  it("skipsHeadersForBackgroundRevalidation", async () => {
    await getEvents({ revalidate: 3600 });
    expect(headersMock).not.toHaveBeenCalled();
  });
});
