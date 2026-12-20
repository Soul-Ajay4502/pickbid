// Share images: server-rendered PNGs of a sale, a result, a team or an award,
// made to be posted instead of screenshotted. This file is shared by the
// renderers and the share dialog, so it stays free of server and React code.

export const SHARE_FORMATS = {
  /** WhatsApp status and Instagram stories. */
  story: { width: 1080, height: 1920, label: 'Story', ratio: '9:16' },
  /** A feed post or a group chat, where a tall image gets cropped. */
  post: { width: 1080, height: 1350, label: 'Post', ratio: '4:5' },
} as const;

export type ShareFormat = keyof typeof SHARE_FORMATS;

export function parseShareFormat(value: string | null): ShareFormat {
  return value === 'post' ? 'post' : 'story';
}

export type ShareSubject =
  | { kind: 'sold'; playerId: string }
  | { kind: 'match'; matchId: string }
  | { kind: 'team'; teamId: string }
  | { kind: 'award'; awardId: string };

/**
 * Where a subject's image is drawn. `version` changes whenever what the image
 * shows does (a corrected price, a new result), so a cached copy of the old
 * one is never handed out under the same address.
 */
export function shareImagePath(leagueId: string, subject: ShareSubject, format: ShareFormat, version: string): string {
  const id = subject.kind === 'sold' ? subject.playerId
    : subject.kind === 'match' ? subject.matchId
    : subject.kind === 'team' ? subject.teamId
    : subject.awardId;
  const params = new URLSearchParams({ format, v: version });
  return `/api/leagues/${encodeURIComponent(leagueId)}/share/${subject.kind}/${encodeURIComponent(id)}?${params}`;
}
