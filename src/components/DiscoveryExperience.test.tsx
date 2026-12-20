// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_DISCOVERY_FILTERS } from "@/lib/discoveryFilters";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/components/EventCard", () => ({ EventCard: ({ event }: { event: { title: string } }) => <p>{event.title}</p> }));
vi.mock("@/components/filters/FilterBar", () => ({
  FilterBar: ({ onChange }: { onChange: (v: { query: string }) => void }) => (
    <><button onClick={() => onChange({ query: "first" })}>first</button><button onClick={() => onChange({ query: "second" })}>second</button></>
  ),
}));

import { DiscoveryExperience } from "@/components/DiscoveryExperience";

const page = (title: string) => ({ items: [{ id: title, title }], nextCursor: null, hasNext: false });
const empty = { items: [], nextCursor: null, hasNext: false };
const json = (body: unknown) => ({ ok: true, json: async () => body }) as Response;

describe("DiscoveryExperience", () => {
  const pending: Record<string, (r: Response) => void> = {};
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn((url: string) => {
      if (url.startsWith("/api/events?")) {
        const key = new URL(url, "http://x").searchParams.get("query") ?? "";
        return new Promise<Response>((resolve) => { pending[key] = resolve; }); // ignores abort on purpose
      }
      return Promise.resolve(json(url.includes("facets") ? {} : empty));
    }));
  });
  afterEach(() => { replace.mockClear(); cleanup(); vi.unstubAllGlobals(); });

  it("staleResponseIgnored", async () => {
    render(<DiscoveryExperience initialEvents={empty as never} initialMap={empty as never} initialFacets={{} as never} initialFilters={EMPTY_DISCOVERY_FILTERS} />);
    await act(async () => { fireEvent.click(screen.getByText("first")); });
    await act(async () => { fireEvent.click(screen.getByText("second")); });
    await act(async () => { pending["second"](json(page("SECOND"))); });
    await act(async () => { pending["first"](json(page("FIRST"))); });
    expect(screen.getByText("SECOND")).toBeTruthy();
    expect(screen.queryByText("FIRST")).toBeNull();
  });

  it("doesNotNavigateAfterUnmount", async () => {
    const { unmount } = render(<DiscoveryExperience initialEvents={empty as never} initialMap={empty as never} initialFacets={{} as never} initialFilters={EMPTY_DISCOVERY_FILTERS} />);
    await act(async () => { fireEvent.click(screen.getByText("first")); });
    unmount();
    await act(async () => { pending["first"](json(page("LATE"))); });
    expect(replace).not.toHaveBeenCalled();
  });
});
