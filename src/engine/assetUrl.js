/**
 * Resolve asset paths safely relative to Vite's `import.meta.env.BASE_URL`
 * so assets work identically in local dev, preview, and GitHub Pages subpaths
 * like `/Not-Errors/` (never emitting root-relative `/...` paths).
 * Leaves `blob:`, `data:`, `http:`, `https:`, and protocol-relative URLs untouched.
 *
 * @param {string | null | undefined} rawPath
 * @returns {string}
 */
export function resolveAssetUrl(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed) return '';
  if (/^(blob:|data:|https?:|\/\/)/i.test(trimmed)) return trimmed;

  const base =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL
      ? import.meta.env.BASE_URL
      : './';

  // Ensure trailing slash and strip leading `./` or `/` on the asset path
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanedPath = trimmed.replace(/^(\.\/|\/)+/, '');
  return `${normalizedBase}${cleanedPath}`;
}
