import slugifyLib from "slugify";

export function makeSlug(text: string, id?: number): string {
  const base = slugifyLib(text, { lower: true, strict: true, trim: true });
  return id ? `${base}-${id}` : base;
}
