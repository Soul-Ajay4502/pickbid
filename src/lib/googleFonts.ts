// Whole TrueType files from Google Fonts for satori (ImageResponse), cached for
// the life of the instance so only the first render pays for them. A failed
// fetch isn't cached, and the caller then falls back to the bundled face
// rather than failing the image.

const fontCache = new Map<string, Promise<ArrayBuffer | null>>();

export function loadFont(family: string, weight: number, italic = false): Promise<ArrayBuffer | null> {
  const key = `${family}:${weight}:${italic ? 'i' : 'n'}`;
  let pending = fontCache.get(key);
  if (!pending) {
    pending = (async () => {
      try {
        const axis = italic ? `ital,wght@1,${weight}` : `wght@${weight}`;
        // A plain server fetch is served TrueType, which satori reads (it can't read woff2).
        const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:${axis}`;
        const css = await (await fetch(cssUrl, { signal: AbortSignal.timeout(4000) })).text();
        const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
        if (!src) return null;
        const res = await fetch(src, { signal: AbortSignal.timeout(6000) });
        return res.ok ? await res.arrayBuffer() : null;
      } catch {
        return null;
      }
    })();
    fontCache.set(key, pending);
    void pending.then((data) => { if (!data) fontCache.delete(key); });
  }
  return pending;
}
