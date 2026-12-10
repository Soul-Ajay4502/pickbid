import { NextResponse } from 'next/server';
import { CONSOLE_APP } from '@/lib/consoleApp';

export const dynamic = 'force-static';

/**
 * The console's web app manifest. Its own `id` and an `/admin` scope make it a
 * second installable app beside the main one (`id` and scope `/`): one icon
 * opens Pickbid as a user, the other opens straight into the console.
 * Linked only from `/admin` pages, so nobody else is offered it.
 */
export function GET() {
  return NextResponse.json(
    {
      id: '/admin',
      name: CONSOLE_APP.name,
      short_name: CONSOLE_APP.shortName,
      description: 'The Pickbid owner console: platform analytics, leagues, users and the support inbox.',
      start_url: '/admin',
      scope: '/admin',
      display: 'standalone',
      background_color: CONSOLE_APP.bg,
      theme_color: CONSOLE_APP.bg,
      icons: [
        { src: `${CONSOLE_APP.icon}?size=192`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `${CONSOLE_APP.icon}?size=512`, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: `${CONSOLE_APP.icon}?size=512`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' } },
  );
}
