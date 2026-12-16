import { NextRequest, NextResponse } from 'next/server';
import { getSponsors, isLeagueSlugTaken, isSlugConflict, updateLeague } from '@/lib/store';
import { requireLeagueManager } from '@/lib/leagueAuth';
import { logLeagueActivity } from '@/lib/activityLog';
import { parseHubSettings } from '@/lib/tournament';
import { revalidateHub } from '@/lib/tournamentHub';
import type { HubSettings, League } from '@/lib/types';

// The organizer's Tournament Hub settings: the public address, the details the
// hub shows and which of its pages are on. Creator or co-organizer, like every
// other league setting — and the platform owner through `requireLeagueManager`.
// Visibility itself stays the league's `isPublic`, switched by the league PATCH;
// the hub has no permission model of its own.

const PRIVATE = { 'Cache-Control': 'private, no-store' };

function toSettings(league: League, sponsorCount: number): HubSettings {
  return {
    slug: league.slug,
    isPublic: league.isPublic,
    name: league.name,
    logoUrl: league.logoUrl,
    coverUrl: league.coverUrl,
    shortName: league.shortName,
    season: league.season,
    description: league.description,
    venue: league.venue,
    startDate: league.startDate,
    endDate: league.endDate,
    auctionAt: league.auctionAt,
    overs: league.overs,
    ballType: league.ballType,
    hubHiddenSections: league.hubHiddenSections,
    sponsorCount,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { error, status, league } = await requireLeagueManager(id);
    if (error !== null) return NextResponse.json({ error }, { status, headers: PRIVATE });
    const sponsors = await getSponsors(id);
    return NextResponse.json(toSettings(league, sponsors.length), { headers: PRIVATE });
  } catch (error) {
    console.error('Error reading hub settings:', error);
    return NextResponse.json({ error: 'Failed to load Tournament Hub settings' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const access = await requireLeagueManager(id);
    const { error, status, league } = access;
    if (error !== null) return NextResponse.json({ error }, { status });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid settings' }, { status: 400 });
    }
    const parsed = parseHubSettings(body as Record<string, unknown>, league);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { patch } = parsed;

    if (patch.slug && patch.slug !== league.slug && await isLeagueSlugTaken(patch.slug, id)) {
      return NextResponse.json({ error: 'Another tournament already uses that address' }, { status: 409 });
    }

    const updated = await updateLeague(id, patch);
    if (!updated) return NextResponse.json({ error: 'League not found' }, { status: 404 });
    logLeagueActivity(access, 'league.hub_updated');
    // The old address too: it must stop answering now, not when its cache ages out
    revalidateHub(league.slug, updated.slug);

    const sponsors = await getSponsors(id);
    return NextResponse.json(toSettings(updated, sponsors.length));
  } catch (error) {
    if (isSlugConflict(error)) {
      return NextResponse.json({ error: 'Another tournament already uses that address' }, { status: 409 });
    }
    console.error('Error saving hub settings:', error);
    return NextResponse.json({ error: 'Failed to save Tournament Hub settings' }, { status: 500 });
  }
}
