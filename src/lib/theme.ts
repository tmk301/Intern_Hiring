// The CMS currently stores one light palette. Ignore only its color overrides
// in dark mode so the original content, layout, images and cached settings survive.
export function withoutColorOverrides<T extends object>(settings: T) {
  const result = { ...settings };
  for (const key in result) {
    if (key.endsWith("Color")) delete result[key];
  }
  return result;
}
