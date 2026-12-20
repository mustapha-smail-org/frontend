import type { CursorPage, EventDetail, EventFacets, EventMapMarker, EventSearchOptions, EventSummary } from "@/lib/types";
import type { z } from "zod";
import { ApiError } from "@/lib/clientApi";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { categoriesSchema, eventDetailSchema, eventFacetsSchema, eventMapPageSchema, eventSummaryPageSchema } from "@/lib/contracts";

export const serverApiBase = process.env.CITYPULSE_API_BASE_URL ?? "http://localhost:8080";

export { ApiError, reportEvent, submitFeedback } from "@/lib/clientApi";

export function eventSearchParams(options: EventSearchOptions = {}) {
  const params = new URLSearchParams();
  params.set("sort", options.sort ?? "START_DATE");
  params.set("limit", String(options.limit ?? 12));
  if (options.period) params.set("period", options.period);
  if (options.date) params.set("date", options.date);
  if (options.query?.trim()) params.set("query", options.query.trim());
  if (options.category) params.set("category", options.category);
  for (const category of options.categories ?? []) params.append("categories", category);
  for (const arrondissement of options.arrondissements ?? []) params.append("arrondissements", arrondissement);
  if (options.pricing && options.pricing !== "ALL") params.set("pricing", options.pricing);
  if (options.environment) params.set("environment", options.environment);
  if (options.cursor) params.set("cursor", options.cursor);
  return params;
}

const DEFAULT_REVALIDATE = 60;

// Visitor IP for the gateway's per-IP limiter; empty at build time or outside a request.
async function clientIpHeader(): Promise<Record<string, string>> {
  try {
    const ip = (await headers()).get("x-forwarded-for");
    return ip ? { "x-forwarded-for": ip } : {};
  } catch (error) {
    unstable_rethrow(error);
    return {};
  }
}

async function getJson<T>(path: string, schema: z.ZodType<T>, revalidate = DEFAULT_REVALIDATE): Promise<T> {
  // A custom revalidate marks background (sitemap) fetches: no visitor, and headers() would make the route dynamic.
  const ip = revalidate === DEFAULT_REVALIDATE ? await clientIpHeader() : {};
  const response = await fetch(`${serverApiBase}${path}`, {
    headers: { Accept: "application/json", ...ip },
    next: { revalidate },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new ApiError(response.status, path);
  return schema.parse(await response.json());
}

export function getEvents(options: EventSearchOptions = {}) {
  return getJson<CursorPage<EventSummary>>(`/api/v1/events?${eventSearchParams(options)}`, eventSummaryPageSchema, options.revalidate);
}
export function getMapEvents(options: EventSearchOptions = {}) {
  return getJson<CursorPage<EventMapMarker>>(`/api/v1/events/map?${eventSearchParams({ ...options, limit: options.limit ?? 100 })}`, eventMapPageSchema);
}
export function getCategories() { return getJson<string[]>("/api/v1/categories", categoriesSchema); }
export function getFacets(options: EventSearchOptions = {}) {
  return getJson<EventFacets>(`/api/v1/events/facets?${eventSearchParams(options)}`, eventFacetsSchema);
}
export function getEventBySlug(slug: string) {
  return getJson<EventDetail>(`/api/v1/events/slug/${encodeURIComponent(slug)}`, eventDetailSchema);
}
