import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { CONSOLE_APP, CONSOLE_ICON_SIZES } from '@/lib/consoleApp';

/**
 * The console app's icon: the main app's gavel in gold on deep pavilion green,
 * so the two sit side by side on a home screen without being confused. Full
 * bleed with the mark inside the central 60%, so it is safe as `maskable` too.
 * `?size=` picks one of the sizes the manifest and pages ask for.
 */
export function GET(request: NextRequest) {
  const asked = Number(request.nextUrl.searchParams.get('size'));
  const size = (CONSOLE_ICON_SIZES as readonly number[]).includes(asked) ? asked : 512;
  const mark = Math.round(size * 0.46);
  const ring = Math.round(size * 0.66);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
          backgroundImage: `radial-gradient(circle at 30% 25%, ${CONSOLE_APP.green} 0%, ${CONSOLE_APP.bg} 75%)`,
        }}
      >
        <div
          style={{
            width: ring, height: ring, display: 'flex', alignItems: 'center', justifyContent: 'center',
            borderRadius: ring, border: `${Math.max(2, Math.round(size * 0.012))}px solid ${CONSOLE_APP.gold}`,
          }}
        >
          <svg
            width={mark} height={mark} viewBox="0 0 24 24" fill="none" stroke={CONSOLE_APP.gold}
            strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round"
          >
            <path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8" />
            <path d="m16 16 6-6" />
            <path d="m8 8 6-6" />
            <path d="m9 7 8 8" />
            <path d="m21 11-8-8" />
          </svg>
        </div>
      </div>
    ),
    {
      width: size, height: size,
      headers: { 'Cache-Control': 'public, max-age=86400, immutable' },
    },
  );
}
