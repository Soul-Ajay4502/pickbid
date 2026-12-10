import { isTrustedImageUrl } from './imageUrl';

/** Big enough for any sized Cloudinary derivative or avatar we draw. */
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 5000;

/**
 * Fetch a stored image and inline it as a data URI, so satori never fetches
 * (and never throws) at render time. Returns null on any problem: an untrusted
 * host, a redirect, a non-image, a slow or oversized response.
 *
 * Server-only. The one way the certificate, poster and OG renderers load a
 * remote image: `isTrustedImageUrl` keeps them from being pointed at arbitrary
 * addresses, and the timeout and byte cap keep a bad URL from holding a
 * function open or exhausting its memory.
 */
export async function fetchImageDataUri(
  url: string | null | undefined,
  { allowSvg = true }: { allowSvg?: boolean } = {}
): Promise<string | null> {
  if (!isTrustedImageUrl(url)) return null;
  try {
    // A redirect could leave the trusted hosts, so it is a failure, not followed
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok || !res.body) return null;
    const type = res.headers.get('content-type') || 'image/png';
    if (!type.startsWith('image/') || (!allowSvg && type.includes('svg'))) return null;
    if (Number(res.headers.get('content-length') ?? 0) > MAX_IMAGE_BYTES) return null;

    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return `data:${type};base64,${Buffer.concat(chunks).toString('base64')}`;
  } catch {
    return null;
  }
}
