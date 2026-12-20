"use client";

import { createContext, useContext, type ReactNode } from "react";

/** CARTO basemap key, read server-side from the runtime env (CARTO_API_KEY) in
 *  the layout. Not NEXT_PUBLIC, so it is per-environment and not baked in. */
const CartoKeyContext = createContext<string>("");

export function MapKeyProvider({ cartoKey, children }: { cartoKey: string; children: ReactNode }) {
  return <CartoKeyContext.Provider value={cartoKey}>{children}</CartoKeyContext.Provider>;
}

export function useCartoKey(): string {
  return useContext(CartoKeyContext);
}
