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
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !TRUSTED_IMAGE_HOST.test(parsed.hostname)) return false;
    // res.cloudinary.com serves every Cloudinary account, so the host alone
    // would let a card show an image a stranger hosts and can swap at will.
    // The cloud name is server-only, so a form skips this; the server, which
    // writes and fetches these URLs, always checks it.
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    return !cloud || parsed.hostname !== 'res.cloudinary.com' || parsed.pathname.startsWith(`/${cloud}/`);
  } catch {
    return false;
  }
}
