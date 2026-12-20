import { describe, expect, it } from "vitest";
import { cartoTileUrl } from "@/lib/mapTiles";

describe("cartoTileUrl", () => {
  it("selects the dark or light CARTO basemap by theme", () => {
    expect(cartoTileUrl(true, "k")).toContain("/dark_all/");
    expect(cartoTileUrl(false, "k")).toContain("/light_all/");
    expect(cartoTileUrl(false, "k")).toMatch(/^https:\/\/\{s\}\.basemaps\.cartocdn\.com\//);
  });
  it("appends the key as `key`", () => expect(cartoTileUrl(false, "abc")).toMatch(/light_all\/\{z\}\/\{x\}\/\{y\}\{r\}\.png\?key=abc$/));
  it("url-encodes the key", () => expect(cartoTileUrl(true, "a b")).toContain("?key=a%20b"));
  it("omits the query when key is empty", () => expect(cartoTileUrl(true, "")).not.toContain("?"));
});
