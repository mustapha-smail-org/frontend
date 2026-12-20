// Browser-side API helpers: kept apart from api.ts, which imports server-only next/headers.
export class ApiError extends Error {
  constructor(public readonly status: number, path: string) {
    super(`API ${path} returned ${status}`);
  }
}

async function postJson<T>(path: string, payload: unknown) {
  const response = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new ApiError(response.status, path);
  return (await response.json()) as T;
}
export function submitFeedback(payload: { type: string; message: string; email?: string }) {
  return postJson<{ id: string; status: string }>("/api/feedback", payload);
}
export function reportEvent(slug: string, payload: { type: string; message?: string; email?: string }) {
  return postJson<{ id: string; status: string }>(`/api/events/${encodeURIComponent(slug)}/reports`, payload);
}
