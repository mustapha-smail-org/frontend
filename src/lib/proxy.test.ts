import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxyGet, proxyPost } from "@/lib/proxy";

function upstream(body: string, status = 200, contentType: string | null = "application/json") {
  return { status, text: async () => body, headers: { get: (_: string) => contentType } } as unknown as Response;
}

describe("BFF proxy", () => {
  beforeEach(() => vi.stubGlobal("fetch", vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it("forwards the query string on GET and passes the upstream status through", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(upstream('{"items":[]}', 200));
    const res = await proxyGet(new NextRequest("http://localhost/api/events?limit=5"), "/api/v1/events");
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/events?limit=5");
    expect(res.status).toBe(200); expect(await res.text()).toBe('{"items":[]}');
  });
  it("falls back to a JSON content-type when the upstream omits one", async () => {
    vi.mocked(fetch).mockResolvedValue(upstream("{}", 200, null));
    const res = await proxyGet(new NextRequest("http://localhost/api/categories"), "/api/v1/categories");
    expect(res.headers.get("Content-Type")).toBe("application/json");
  });
  it("relays the request body and status on POST", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(upstream('{"id":"1"}', 201));
    const req = new NextRequest("http://localhost/api/feedback", { method: "POST", body: '{"type":"BUG"}' });
    const res = await proxyPost(req, "/api/v1/feedback");
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: "POST", body: '{"type":"BUG"}' });
    expect(res.status).toBe(201);
  });

  it("forwardsXForwardedFor on GET and POST", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(upstream("{}"));
    const headers = { "x-forwarded-for": "1.2.3.4" };
    await proxyGet(new NextRequest("http://localhost/api/events", { headers }), "/api/v1/events");
    await proxyPost(new NextRequest("http://localhost/api/feedback", { method: "POST", body: "{}", headers }), "/api/v1/feedback");
    for (const call of fetchMock.mock.calls) expect(call[1]?.headers).toMatchObject({ "x-forwarded-for": "1.2.3.4" });
  });
  it("omitsHeaderWhenAbsent", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(upstream("{}"));
    await proxyGet(new NextRequest("http://localhost/api/events"), "/api/v1/events");
    await proxyPost(new NextRequest("http://localhost/api/feedback", { method: "POST", body: "{}" }), "/api/v1/feedback");
    for (const call of fetchMock.mock.calls) expect(call[1]?.headers).not.toHaveProperty("x-forwarded-for");
  });
  it("proxyReturns502JsonOnUpstreamError", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("fetch failed"));
    const get = await proxyGet(new NextRequest("http://localhost/api/events"), "/api/v1/events");
    expect(get.status).toBe(502); expect(await get.json()).toEqual({ error: "upstream" });
    const post = await proxyPost(new NextRequest("http://localhost/api/feedback", { method: "POST", body: "{}" }), "/api/v1/feedback");
    expect(post.status).toBe(502); expect(await post.json()).toEqual({ error: "upstream" });
  });
});
