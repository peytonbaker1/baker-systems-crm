// Tiny template filler: "Check in with {{contact.name}}" -> "Check in with John & Jill Doe".
// Any contact field works, e.g. {{contact.city}}. Unknown or empty fields become "".
import type { Contact } from "@/drizzle/schema";

export function fillTemplate(template: string, contact: Contact): string {
  return template.replace(/\{\{\s*contact\.(\w+)\s*\}\}/g, (_match, field: string) => {
    const value = (contact as Record<string, unknown>)[field];
    return value === null || value === undefined ? "" : String(value);
  });
}
