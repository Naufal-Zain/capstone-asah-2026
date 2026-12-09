const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';
const STORAGE_URL = `${BASE_URL.replace(/\/api\/?$/, '')}/storage`;

/**
 * Resolve a stored media path (e.g. "products/abc.jpg") into a public URL.
 * Returns null when the product has no image so callers can render a fallback.
 */
export function mediaUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path) || path.startsWith('blob:')) return path;
  return `${STORAGE_URL}/${String(path).replace(/^\/+/, '')}`;
}
