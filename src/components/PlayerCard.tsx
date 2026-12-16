'use client';

import type { ComponentType } from 'react';
import { Button } from '@/components/ui/button';
import type { Player } from '@/lib/types';
import { getTemplate, DEFAULT_TEMPLATE_ID } from '@/lib/templates';
import { toCardStyleId, type CardStyleId } from '@/lib/cardStyles';
import { CARD_W, type CardFaceProps } from './player-card/shared';
import OriginalFace from './player-card/OriginalFace';
import {
  BroadcastFace, FoilFace, HeadlineFace, IvoryFace, MedallionFace, ScoreboardFace, SpineFace, SpotlightFace,
} from './player-card/faces';

export { CARD_W, CARD_H, cardPhotoUrl } from './player-card/shared';

const FACES: Record<CardStyleId, ComponentType<CardFaceProps>> = {
  spotlight: SpotlightFace,
  foil: FoilFace,
  broadcast: BroadcastFace,
  ivory: IvoryFace,
  spine: SpineFace,
  headline: HeadlineFace,
  medallion: MedallionFace,
  scoreboard: ScoreboardFace,
  original: OriginalFace,
};

interface PlayerCardProps {
  player: Player;
  templateId?: string;
  /** The league's card layout; anything missing or unknown draws the default. */
  cardStyle?: string;
  leagueName?: string;
  conductedBy?: string;
  logoUrl?: string;
  showEdit?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  pdfMode?: boolean;
  /**
   * Fetch the photo ahead of the page's other images. For the cards on screen
   * when a page opens — one of them is usually its largest paint.
   */
  priority?: boolean;
}

export default function PlayerCard({
  player,
  templateId = DEFAULT_TEMPLATE_ID,
  cardStyle,
  leagueName = 'Cricket League',
  conductedBy = 'League Organiser',
  logoUrl = '',
  showEdit,
  onEdit,
  onDelete,
  pdfMode,
  priority,
}: PlayerCardProps) {
  const Face = FACES[toCardStyleId(cardStyle)];
  const card = (
    <Face
      player={player}
      t={getTemplate(templateId)}
      leagueName={leagueName}
      conductedBy={conductedBy}
      logoUrl={logoUrl}
      priority={priority}
    />
  );

  if (pdfMode) return card;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      {card}
      {showEdit && (
        <div style={{ display: 'flex', gap: 8, width: CARD_W }}>
          {onEdit && <Button size="sm" variant="outline" onClick={onEdit} className="flex-1 text-xs">Edit</Button>}
          {onDelete && <Button size="sm" variant="outline" onClick={onDelete} className="flex-1 text-xs text-red-500 border-red-300 hover:bg-red-50 dark:hover:bg-red-950">Delete</Button>}
        </div>
      )}
    </div>
  );
}
