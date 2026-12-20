import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { arrondissementLabel, formatDateRange, formatEventDate, formatSchedule, isEnded, priceLabel } from "@/lib/format";

describe("formatSchedule", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-06-15T12:00:00+02:00")); });
  afterEach(() => { vi.useRealTimers(); });
  it("uses the next display occurrence instead of a historical source start", () => {
    expect(formatSchedule({ startAt: "2023-01-01T10:00:00+01:00", displayStartAt: "2026-08-22T20:00:00+02:00", ongoing: false })).toContain("samedi 22 août");
  });
  it("labels a continuous event by its end date", () => {
    expect(formatSchedule({ startAt: "2023-01-01T10:00:00+01:00", displayEndAt: "2026-08-31T23:00:00+02:00", ongoing: true })).toBe("Jusqu’au lundi 31 août");
  });
  it("shows the year for a date outside the current Paris year", () => {
    expect(formatSchedule({ displayStartAt: "2027-03-05T20:00:00+01:00", ongoing: false })).toContain("2027");
  });
  it("uses the Paris year, not the UTC year, around New Year", () => {
    vi.setSystemTime(new Date("2026-12-31T23:30:00Z")); // already 2027 in Paris
    expect(formatSchedule({ displayStartAt: "2027-01-10T20:00:00+01:00", ongoing: false })).not.toContain("2027");
    expect(formatSchedule({ displayStartAt: "2026-12-31T20:00:00+01:00", ongoing: false })).toContain("2026");
  });
  it("falls back to the source start, then the label, then a placeholder", () => {
    expect(formatSchedule({ startAt: "2026-08-22T20:00:00+02:00" })).toContain("samedi 22 août");
    expect(formatSchedule({ scheduleLabel: "Tous les jeudis" })).toBe("Tous les jeudis");
    expect(formatSchedule({})).toBe("Date à confirmer");
  });
});

describe("date and pricing labels", () => {
  it("formats a single event date and guards against invalid input", () => {
    expect(formatEventDate("2026-08-22T20:00:00+02:00")).toContain("samedi 22 août");
    expect(formatEventDate(null)).toBe("Date à confirmer");
  });
  it("renders a start/end range, a lone start, and a missing start", () => {
    expect(formatDateRange("2026-08-22T20:00:00+02:00", "2026-08-24T20:00:00+02:00")).toContain(" - ");
    expect(formatDateRange("2026-08-22T20:00:00+02:00", null)).toContain("samedi 22 août");
    expect(formatDateRange(null, null)).toBe("Horaire à confirmer");
  });
  it("normalizes pricing and arrondissement labels", () => {
    expect(priceLabel("gratuit")).toBe("Gratuit"); expect(priceLabel("PAID")).toBe("Payant"); expect(priceLabel(null)).toBe("Tarif à confirmer");
    expect(priceLabel("FREE_CONDITIONAL")).toBe("Gratuit sous condition");
    expect(arrondissementLabel(11)).toBe("Paris 11e"); expect(arrondissementLabel(null)).toBe("Paris");
  });
});

describe("isEnded", () => {
  const now = new Date("2026-12-20T12:00:00+01:00");
  it("is true for an event that ended yesterday", () => {
    expect(isEnded({ startAt: "2026-12-19T10:00:00+01:00", endAt: "2026-12-19T18:00:00+01:00" }, now)).toBe(true);
  });
  it("is false for an event ending tonight at 23:59 Paris", () => {
    expect(isEnded({ startAt: "2026-12-20T10:00:00+01:00", endAt: "2026-12-20T23:59:00+01:00" }, now)).toBe(false);
  });
  it("is false for an ongoing event with no end, true once its start is past and no end", () => {
    expect(isEnded({ startAt: "2026-12-20T18:00:00+01:00", endAt: null }, now)).toBe(false);
    expect(isEnded({ startAt: "2026-12-19T18:00:00+01:00", endAt: null }, now)).toBe(true);
  });
});

describe("formatDateRange across the UTC boundary", () => {
  it("sameParisDayAcrossUtcBoundary", () => {
    // 01:00-03:00 Paris (CEST) is 23:00Z on the 14th to 01:00Z on the 15th.
    expect(formatDateRange("2026-08-15T01:00:00+02:00", "2026-08-15T03:00:00+02:00")).toContain("jusqu'à 03:00");
  });
});
