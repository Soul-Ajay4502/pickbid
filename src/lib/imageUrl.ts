/**
 * The only hosts a stored image URL may point at: our Cloudinary uploads and
 * the Google avatars Auth.js stores for players who never upload a photo. The
 * same pair `next.config.ts` allows for `next/image`.
 *
 * Image URLs come from anonymous card holders, and the server fetches them to
 * draw certificates, posters and link previews. Anything else would let a
 * caller point those fetches at an arbitrary address, and every spectator's
 * browser at a tracking pixel. Checked where a URL is written and again where
 * the server fetches it, so a row written before this rule can't slip through.
 *
 * Client-safe: no Node APIs, so forms can use it too.
 */
const TRUSTED_IMAGE_HOST = /^(res\.cloudinary\.com|lh\d\.googleusercontent\.com)$/;

/** Longest URL accepted for any stored image. */
export const MAX_IMAGE_URL_LENGTH = 1000;

export function isTrustedImageUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > MAX_IMAGE_URL_LENGTH) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && TRUSTED_IMAGE_HOST.test(parsed.hostname);
  } catch {
    return false;
  }
}
