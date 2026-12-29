// What the share sheet says and links to for each subject, so every screen that
// offers the same share sends the same words and the same link.

import { SITE_URL } from '@/lib/seo';
import type { ShareSubject } from '@/lib/shareImage';
import type { LeagueAward, Player, Team } from '@/lib/types';
import { formatINR, preAssignedLabel } from '@/lib/utils';

export interface ShareProps {
  leagueId: string;
  subject: ShareSubject;
  version: string;
  title: string;
  text: string;
  pageUrl: string;
  fileName: string;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pickbid';
const leagueUrl = (leagueId: string, ...rest: string[]) => [`${SITE_URL}/leagues/${leagueId}`, ...rest].join('/');

export function saleShare(leagueId: string, leagueName: string, player: Player, teamName: string): ShareProps {
  const icon = !!player.isIcon && !player.soldPrice;
  return {
    leagueId,
    subject: { kind: 'sold', playerId: player.id },
    version: [player.teamId, player.soldPrice ?? 0, player.name, player.photo.length].join('.'),
    title: icon ? `Share this ${preAssignedLabel(player)?.toLowerCase()} pick` : 'Share this sale',
    text: icon
      ? player.preAssignedRole
        ? `${player.name} joins ${teamName} as ${player.preAssignedRole} at ${leagueName} 🏏`
        : `${player.name} is ${teamName}’s icon pick at ${leagueName} 🏏`
      : `${player.name} goes to ${teamName} for ${formatINR(player.soldPrice ?? 0)} at ${leagueName} 🏏`,
    pageUrl: leagueUrl(leagueId),
    fileName: slug(player.name),
  };
}

/** `fixture` names the match ("Cat vs Tyma"); `version` changes whenever its result does. */
export function matchShare(leagueId: string, leagueName: string, matchId: string, fixture: string, result: string, version: string): ShareProps {
  return {
    leagueId,
    subject: { kind: 'match', matchId },
    version,
    title: 'Share this result',
    text: `${fixture}: ${result} — ${leagueName} 🏏`,
    pageUrl: leagueUrl(leagueId, 'matches', matchId),
    fileName: slug(fixture),
  };
}

/** `recipient` is who the award names now; `pageUrl` lands on it in the honours board. */
export function awardShare(leagueId: string, leagueName: string, award: LeagueAward, recipient: string, pageUrl: string): ShareProps {
  return {
    leagueId,
    subject: { kind: 'award', awardId: award.id },
    version: [award.title, recipient, award.details, award.player?.photo.length, award.team?.colorHex].join('.'),
    title: `Share ${award.title}`,
    text: `🏆 ${award.title}: ${recipient}${award.details ? ` — ${award.details}` : ''} at ${leagueName}`,
    pageUrl,
    fileName: slug(`${award.title} ${recipient}`),
  };
}

export function teamShare(leagueId: string, leagueName: string, team: Team, squadVersion: string): ShareProps {
  return {
    leagueId,
    subject: { kind: 'team', teamId: team.id },
    version: [team.name, team.colorHex, team.logoUrl.length, squadVersion].join('.'),
    title: `Share ${team.name}`,
    text: `Meet ${team.name} at ${leagueName} 🏏`,
    pageUrl: leagueUrl(leagueId, 'teams', team.id),
    fileName: slug(team.name),
  };
}
