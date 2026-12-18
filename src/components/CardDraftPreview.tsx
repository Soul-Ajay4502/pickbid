'use client';

import PlayerCard from '@/components/PlayerCard';
import { CARD_H, CARD_W } from '@/components/player-card/shared';
import type { CardDraft } from '@/components/PlayerForm';
import type { League, Player } from '@/lib/types';

/** What a card needs from its league to be drawn: its style, colours and branding. */
export type CardPreviewLeague = Pick<League, 'id' | 'name' | 'templateId' | 'cardStyle' | 'conductedBy' | 'logoUrl'>;

/**
 * The league's own card — its style and colours — drawn from a `PlayerForm`
 * as it stands, so what you see is what goes in the grid. Scaled from the
 * card's fixed 340px to fit the form's photo column.
 */
export default function CardDraftPreview({ draft, league, placeholderName, scale = '[--s:0.32] sm:[--s:0.38] lg:[--s:0.705]' }: {
  draft: CardDraft;
  league: CardPreviewLeague | null;
  placeholderName: string;
  /** Sets `--s`, the card's scale, per breakpoint. Defaults to the form's photo column. */
  scale?: string;
}) {
  const player: Player = {
    id: 'preview',
    leagueId: league?.id ?? 'preview',
    name: draft.name.trim() || placeholderName,
    photo: draft.photo,
    battingType: draft.battingType,
    bowlingType: draft.bowlingType,
    role: draft.role,
    isWicketKeeper: draft.isWicketKeeper,
    creatorTokenHash: '',
    // The card prints its season from this, so a new card reads as this year's
    createdAt: new Date().toISOString(),
  };
  return (
    <figure aria-label="Card preview" className="shrink-0 self-start lg:self-center">
      <div className={scale}
        style={{ width: `calc(${CARD_W}px * var(--s))`, height: `calc(${CARD_H}px * var(--s))` }}>
        <div className="drop-shadow-[0_24px_40px_rgb(0_0_0/0.35)]"
          style={{ width: CARD_W, height: CARD_H, transform: 'scale(var(--s))', transformOrigin: 'top left' }}>
          <PlayerCard
            player={player}
            templateId={league?.templateId}
            cardStyle={league?.cardStyle}
            leagueName={league?.name}
            conductedBy={league?.conductedBy}
            logoUrl={league?.logoUrl}
            pdfMode
          />
        </div>
      </div>
    </figure>
  );
}
