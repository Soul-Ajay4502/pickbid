'use client';

import { Check } from 'lucide-react';
import PlayerCard, { CARD_W, CARD_H } from '@/components/PlayerCard';
import { CARD_STYLES, type CardStyleId } from '@/lib/cardStyles';
import { getTemplate } from '@/lib/templates';
import type { Player } from '@/lib/types';

interface CardStyleSelectorProps {
  value: CardStyleId;
  onChange: (id: CardStyleId) => void;
  /** The league's colours, so each preview is the card the league would get. */
  templateId: string;
  leagueName: string;
}

const PREVIEW_SCALE = 0.42;

/** A player in a cap, so the previews show where a photo goes. */
function samplePhoto(templateId: string) {
  const { borderColor } = getTemplate(templateId);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="962" viewBox="0 0 340 481">
    <rect width="340" height="481" fill="#8fa3ad"/><rect y="250" width="340" height="231" fill="#6d8a72"/>
    <path d="M40 481c0-150 45-205 130-205s130 55 130 205z" fill="#f1f1ee"/>
    <path d="M135 280l35 48 35-48v-40h-70z" fill="#a9744f"/>
    <ellipse cx="170" cy="188" rx="54" ry="68" fill="#b9835c"/>
    <path d="M112 172c-4-52 22-84 58-84s62 32 58 84c-36-16-80-16-116 0z" fill="${borderColor}"/>
    <path d="M108 172c34-20 90-20 124 0 10 6 8 14-2 13-36-12-84-12-120 0-10 1-12-7-2-13z" fill="#26323a"/>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const SAMPLE_PLAYER: Player = {
  id: 'preview', leagueId: 'preview', name: 'Arun Kumar', photo: '',
  battingType: 'Right-Hand Bat', bowlingType: 'Right-Arm Fast', role: 'All-Rounder', isWicketKeeper: false,
  creatorTokenHash: '', createdAt: '2026-01-10T00:00:00.000Z',
  statsMatches: 42, statsRuns: 1180, statsWickets: 37, statsAverage: 32.4, statsSR: 138,
};

export default function CardStyleSelector({ value, onChange, templateId, leagueName }: CardStyleSelectorProps) {
  const player = { ...SAMPLE_PLAYER, photo: samplePhoto(templateId) };
  return (
    <div className="grid grid-cols-2 justify-items-center gap-x-3 gap-y-5 sm:grid-cols-3">
      {CARD_STYLES.map((style) => {
        const selected = value === style.id;
        return (
          <button
            key={style.id}
            type="button"
            onClick={() => onChange(style.id)}
            aria-pressed={selected}
            className="group text-left"
            style={{ width: CARD_W * PREVIEW_SCALE }}
          >
            <div
              aria-hidden="true"
              className={`relative overflow-hidden rounded-lg transition-shadow ${
                selected ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : 'group-hover:ring-2 group-hover:ring-border'
              }`}
              style={{ width: CARD_W * PREVIEW_SCALE, height: CARD_H * PREVIEW_SCALE }}
            >
              <div style={{ position: 'absolute', top: 0, left: 0, width: CARD_W, height: CARD_H, transform: `scale(${PREVIEW_SCALE})`, transformOrigin: 'top left' }}>
                <PlayerCard player={player} templateId={templateId} cardStyle={style.id} leagueName={leagueName} conductedBy="your club" pdfMode />
              </div>
            </div>
            <p className="mt-2 flex items-center gap-1 text-sm font-semibold text-foreground">
              {style.name}
              {selected && <Check className="h-3.5 w-3.5 text-primary" />}
            </p>
            <p className="text-xs text-muted-foreground">{style.description}</p>
          </button>
        );
      })}
    </div>
  );
}
