import { notFound, redirect } from 'next/navigation';
import { SITE_NAME } from '@/lib/seo';
import { JsonLd, breadcrumbSchema, sportsEventSchema } from '@/lib/jsonLd';
import { HUB_SECTION_LABEL, tournamentPath, tournamentTitle, tournamentUrl } from '@/lib/tournament';
import { hubAddressForLeagueId, loadTournament, overviewDescription } from '@/lib/tournamentHub';
import HubNav from '@/components/tournament/HubNav';
import ShareTournament from '@/components/tournament/ShareTournament';
import { HubFooter, shareMessage } from '@/components/tournament/HubChrome';
import { displayBroadcast } from '@/components/broadcast/font';
import '@/components/broadcast/broadcast.css';

/**
 * Every `/tournaments/{slug}/*` page: the tournament's own navigation above,
 * its footer below.
 *
 * Rendering: incremental static regeneration. Nothing under this segment reads
 * the session, cookies or headers, so each page is rendered once and served
 * from the cache to everyone until it is 30 seconds old; the next visit after
 * that re-renders it in the background. That is what lets one link go round a
 * WhatsApp group of hundreds without each phone costing a set of queries. The
 * parts that must be live to the second — the auction board and a match being
 * scored — are client islands polling their own edge-cached feeds. Organizer
 * writes that change what the hub *is* (visibility, address, details) also
 * revalidate it on the spot; see the hub and league PATCH handlers.
 *
 * Access: `loadTournament` returns null for a private league exactly as for a
 * slug that doesn't exist, so the hub never confirms a private tournament.
 */
export const revalidate = 30;

/** No paths at build time (the database isn't reachable there); each is rendered on first visit. */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return [];
}

export default async function TournamentLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug: param } = await params;
  const hub = await loadTournament(param);
  if (!hub) {
    // `/tournaments/{league id}` — the permanent link that survives a slug change
    const target = await hubAddressForLeagueId(param);
    if (target) redirect(target);
    notFound();
  }

  const { league } = hub;
  const slug = league.slug;
  const title = tournamentTitle(league);
  const base = tournamentPath(slug);
  const url = tournamentUrl(slug);
  const items = [
    { href: base, label: 'Overview' },
    ...hub.sections.map((s) => ({ href: tournamentPath(slug, s), label: HUB_SECTION_LABEL[s] })),
  ];
  const matchesHref = hub.sections.includes('fixtures')
    ? tournamentPath(slug, 'fixtures')
    : hub.sections.includes('results') ? tournamentPath(slug, 'results') : null;
  const firstFixture = hub.matches.find((m) => m.matchDate)?.matchDate ?? null;

  return (
    // The match-broadcast look of the app's league screens: its display face and `tm-*` classes
    <div className={`broadcast-scope ${displayBroadcast.variable} pb-2`}>
      <JsonLd
        data={[
          sportsEventSchema({
            name: league.name,
            alternateName: title,
            description: overviewDescription(hub),
            path: base,
            // Only dates that are on a row: the organizer's start date, else
            // the first dated fixture, else when the league was created.
            startDate: league.startDate ?? firstFixture ?? league.createdAt,
            endDate: league.endDate,
            logoUrl: league.logoUrl || null,
            organizerName: league.conductedBy || null,
            teamNames: hub.teams.map((t) => t.name),
            locationName: league.venue,
          }),
          breadcrumbSchema([
            { name: SITE_NAME, path: '/' },
            { name: 'Tournaments', path: '/leagues/discover' },
            { name: title, path: base },
          ]),
        ]}
      />
      <HubNav
        base={base}
        title={title}
        logoUrl={league.logoUrl}
        items={items}
        matchesHref={matchesHref}
        share={<ShareTournament url={url} title={title} message={shareMessage(hub)} qrFileName={`${slug}-qr`} variant="icon" />}
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">{children}</div>
      <HubFooter hub={hub} url={url} />
    </div>
  );
}
