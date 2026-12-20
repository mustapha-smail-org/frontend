import type { MetadataRoute } from "next";
import { getEvents } from "@/lib/api";

export const revalidate = 3600;

const MAX_PAGES = 50;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://panamespot.fr";
  const staticPages: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/aujourdhui`, changeFrequency: "daily", priority: .9 },
    { url: `${base}/decouvrir`, changeFrequency: "daily", priority: .8 },
    { url: `${base}/mentions-legales`, changeFrequency: "yearly", priority: .2 },
    { url: `${base}/confidentialite`, changeFrequency: "yearly", priority: .2 },
    { url: `${base}/conditions-generales`, changeFrequency: "yearly", priority: .2 },
    { url: `${base}/cookies`, changeFrequency: "yearly", priority: .2 },
  ];
  const events: Awaited<ReturnType<typeof getEvents>>["items"] = [];
  let cursor: string | undefined;
  for (let i = 0; i < MAX_PAGES; i++) {
    let page;
    try {
      page = await getEvents({ limit: 100, cursor, revalidate: 3600 });
    } catch (error) {
      console.error(`sitemap: getEvents failed (cursor=${cursor ?? "first"}):`, error instanceof Error ? error.message : error);
      break; // keep what was fetched; only the first page failing leaves static pages
    }
    events.push(...page.items);
    if (!page.hasNext || !page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return [...staticPages, ...events.map((event) => ({ url: `${base}/events/${event.slug}`, lastModified: event.sourceUpdatedAt || undefined, changeFrequency: "weekly" as const, priority: .7 }))];
}
