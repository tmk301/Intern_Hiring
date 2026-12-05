const GOOGLE_MAPS_EMBED_PREFIXES = [
  "https://www.google.com/maps/embed",
  "https://maps.google.com/maps",
];

export const isSafeGoogleMapsEmbedUrl = (value?: string | null): value is string => {
  if (!value) return false;
  const trimmed = value.trim();
  try {
    const uri = new URL(trimmed);
    if (uri.protocol !== "https:") return false;
    return GOOGLE_MAPS_EMBED_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
  } catch {
    return false;
  }
};

export const isSafeImageUrl = (value?: string | null): value is string => {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.startsWith("/")) return true;
  try {
    const uri = new URL(trimmed);
    return uri.protocol === "https:" || uri.protocol === "http:";
  } catch {
    return false;
  }
};
