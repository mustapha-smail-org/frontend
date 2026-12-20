import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ getEvents: vi.fn() }));
import { getEvents } from "@/lib/api";
import sitemap from "./sitemap";

const mocked = vi.mocked(getEvents);
const ev = (slug: string, sourceUpdatedAt: string | null = null) => ({ slug, sourceUpdatedAt }) as never;
const STATIC = 7;

describe("sitemap", () => {
  beforeEach(() => mocked.mockReset());

  it("followsCursorUntilHasNextFalse", async () => {
    mocked
      .mockResolvedValueOnce({ items: [ev("a")], nextCursor: "c1", hasNext: true })
      .mockResolvedValueOnce({ items: [ev("b")], nextCursor: "c2", hasNext: true })
      .mockResolvedValueOnce({ items: [ev("c")], nextCursor: null, hasNext: false });
    const urls = (await sitemap()).map((e) => e.url);
    expect(mocked).toHaveBeenCalledTimes(3);
    expect(mocked).toHaveBeenNthCalledWith(2, { limit: 100, cursor: "c1", revalidate: 3600 });
    expect(urls).toEqual(expect.arrayContaining(["https://panamespot.fr/events/a", "https://panamespot.fr/events/b", "https://panamespot.fr/events/c"]));
  });

  it("stopsAt50Pages", async () => {
    mocked.mockResolvedValue({ items: [ev("x")], nextCursor: "c", hasNext: true });
    await sitemap();
    expect(mocked).toHaveBeenCalledTimes(50);
  });

  it("fallsBackToStaticPagesOnError", async () => {
    mocked.mockImplementationOnce(async () => { throw new Error("down"); });
    const r = await sitemap();
    expect(r).toHaveLength(STATIC);
  });

  it("keepsCollectedEventsWhenLaterPageFails", async () => {
    mocked
      .mockResolvedValueOnce({ items: [ev("a")], nextCursor: "c1", hasNext: true })
      .mockImplementationOnce(async () => { throw new Error("429"); });
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain("https://panamespot.fr/events/a");
    expect(mocked).toHaveBeenCalledTimes(2);
  });

  it("passesOneHourRevalidate", async () => {
    mocked.mockResolvedValueOnce({ items: [], nextCursor: null, hasNext: false });
    await sitemap();
    expect(mocked).toHaveBeenCalledWith(expect.objectContaining({ revalidate: 3600 }));
  });

  it("usesSourceUpdatedAtAsLastModified", async () => {
    mocked.mockResolvedValueOnce({ items: [ev("a", "2026-12-01T10:00:00Z")], nextCursor: null, hasNext: false });
    const entry = (await sitemap()).find((e) => e.url.endsWith("/events/a"));
    expect(entry?.lastModified).toBe("2026-12-01T10:00:00Z");
  });
});
