import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({ getEvents: vi.fn(), getMapEvents: vi.fn() }));
vi.mock("@/components/HomeMapPreview", () => ({ HomeMapPreview: function HomeMapPreview() { return null; } }));
vi.mock("@/components/HeroEvent", () => ({ HeroEvent: function HeroEvent() { return null; } }));
vi.mock("@/components/EventGrid", () => ({ EventGrid: function EventGrid() { return null; } }));

import { getEvents, getMapEvents } from "@/lib/api";
import Home from "@/app/page";

// Names of every component element in the returned tree.
function names(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(names);
  if (!node || typeof node !== "object") return [];
  const el = node as { type?: unknown; props?: { children?: unknown } };
  const own = typeof el.type === "function" ? [el.type.name] : [];
  return [...own, ...names(el.props?.children)];
}

const event = { id: "1", imageUrl: "x" };

describe("Home", () => {
  beforeEach(() => vi.resetAllMocks());

  it("homeRendersWhenMapFails", async () => {
    vi.mocked(getEvents).mockResolvedValue({ items: [event], nextCursor: null, hasNext: false } as never);
    vi.mocked(getMapEvents).mockRejectedValue(new Error("map down"));
    const found = names(await Home());
    expect(found).toContain("HeroEvent");
    expect(found).toContain("EventGrid");
    expect(found).not.toContain("HomeMapPreview");
  });
});
