// Registry: provider id -> provider. To add a source, write its file and add one line here.
import type { PropertyProvider } from "../types";
import { greenvilleCity } from "./greenville-city";

const providers: Record<string, PropertyProvider> = {
  [greenvilleCity.id]: greenvilleCity,
};

/** The source used when the lookup doesn't name one. */
export const DEFAULT_PROVIDER_ID = greenvilleCity.id;

export function getProvider(id: string): PropertyProvider | null {
  return providers[id] ?? null;
}
