import { NextRequest, NextResponse } from "next/server";
import { serverApiBase } from "@/lib/api";

function forwardedFor(request: NextRequest): Record<string, string> {
  const ip = request.headers.get("x-forwarded-for");
  return ip ? { "x-forwarded-for": ip } : {};
}

const upstreamError = () => NextResponse.json({ error: "upstream" }, { status: 502 });

async function relay(call: () => Promise<Response>) {
  try {
    const response = await call();
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
    });
  } catch {
    return upstreamError();
  }
}

export async function proxyGet(request: NextRequest, upstreamPath: string) {
  return relay(() => fetch(`${serverApiBase}${upstreamPath}${request.nextUrl.search}`, {
    headers: { Accept: "application/json", ...forwardedFor(request) },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  }));
}

export async function proxyPost(request: NextRequest, upstreamPath: string) {
  const body = await request.text();
  return relay(() => fetch(`${serverApiBase}${upstreamPath}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", ...forwardedFor(request) },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  }));
}
