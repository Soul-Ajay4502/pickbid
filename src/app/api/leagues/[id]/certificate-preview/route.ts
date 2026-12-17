// GET /api/leagues/[id]/certificate-preview?style=modern — a sample
// participation certificate in one design, for the organizers' picker.
//
// It is the real renderer drawing this league's name, logo, organizer and
// accent around a placeholder player, so what an organizer picks is exactly
// what players will download. Manager-only like every other certificate
// setting; it never reads a card, so no player's details reach it.

import { NextRequest, NextResponse } from 'next/server';
import { getTeams } from '@/lib/store';
import { requireLeagueManager } from '@/lib/leagueAuth';
import { isCertificateStyleId } from '@/lib/certificateStyles';
import { renderCertificate } from '@/app/leagues/[id]/certificate/[playerId]/certificate';
import type { LeagueCertificate } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const style = request.nextUrl.searchParams.get('style');
    if (!isCertificateStyleId(style)) {
      return NextResponse.json({ error: 'Unknown certificate style' }, { status: 400 });
    }
    const { error, status, league } = await requireLeagueManager(id);
    if (error !== null) return NextResponse.json({ error }, { status });

    // A real team name, when there is one, so the citation reads at full length
    const [team] = await getTeams(id, league);
    const sample: LeagueCertificate = {
      leagueId: league.id,
      leagueName: league.name,
      conductedBy: league.conductedBy,
      logoUrl: league.logoUrl,
      templateId: league.templateId,
      style,
      playerId: 'preview',
      playerName: 'Arun Kumar',
      role: 'All-Rounder',
      teamName: team?.name ?? null,
      teamColorHex: team?.colorHex ?? null,
      releasedAt: league.certificatesReleasedAt ?? new Date().toISOString(),
    };
    // Per organizer, and redrawn whenever the league's name, logo or colours
    // change — the picker adds the template to the URL, and a short private
    // cache keeps flicking between designs from re-rendering each one
    return await renderCertificate(sample, {
      headers: { 'Cache-Control': 'private, max-age=120' },
    });
  } catch (error) {
    console.error('Error rendering certificate preview:', error);
    return NextResponse.json({ error: 'Failed to render preview' }, { status: 500 });
  }
}
