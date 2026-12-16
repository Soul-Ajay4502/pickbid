'use client';

import { useState, type ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { SoldMessageCard } from '@/lib/types';
import { cloudinaryImage, cn, formatINR } from '@/lib/utils';
import { initials } from './format';

const FALLBACK_COLOR = '#15803d';

/** A sale, drawn as a signing card in the team's colour instead of a text bubble. */
export default function SoldCard({ card, mine, first, time, status }: {
  card: SoldMessageCard; mine: boolean; first: boolean; time: string; status?: ReactNode;
}) {
  // The photo is the one on the card at the sale; it's gone once the player replaces it
  const [photoFailed, setPhotoFailed] = useState(false);
  const color = /^#[0-9a-f]{6}$/i.test(card.teamColor) ? card.teamColor : FALLBACK_COLOR;

  return (
    <div className={cn('flex px-3 sm:px-[6%]', mine ? 'justify-end' : 'justify-start', first ? 'mt-2.5' : 'mt-1.5')}>
      <article className="w-72 max-w-[85%] overflow-hidden rounded-2xl bg-(--chat-in) text-(--chat-text) shadow-[0_1px_2px_oklch(0_0_0/0.2)]">
        <div
          className="relative flex justify-center px-4 pt-5"
          style={{ background: `radial-gradient(circle at 50% 0%, oklch(1 0 0 / 0.28), transparent 65%), linear-gradient(to bottom, transparent 40%, oklch(0 0 0 / 0.35)), ${color}` }}
        >
          {card.photo && !photoFailed ? (
            // eslint-disable-next-line @next/next/no-img-element -- sized by cloudinaryImage
            <img
              src={cloudinaryImage(card.photo, { w: 288, h: 288 })} alt="" referrerPolicy="no-referrer"
              onError={() => setPhotoFailed(true)}
              className="h-36 w-36 rounded-t-2xl border-4 border-b-0 border-white/90 bg-white object-cover object-top"
            />
          ) : (
            <span className="flex h-36 w-36 items-center justify-center rounded-t-2xl border-4 border-b-0 border-white/90 bg-white text-4xl font-black text-neutral-700">
              {initials(card.playerName)}
            </span>
          )}
          <span className="absolute right-4 bottom-3 -rotate-12 rounded-md border-2 border-red-600 bg-white px-2 py-0.5 text-lg font-black tracking-widest text-red-600 shadow-md">
            SOLD
          </span>
        </div>

        <div className="px-4 pt-3 pb-2">
          <p className="text-xs text-(--chat-meta)">🎉 You’ve been sold!</p>
          <p className="mt-0.5 text-lg leading-tight font-bold wrap-anywhere">{card.playerName}</p>

          <dl className="mt-3 space-y-2 border-t border-dashed border-(--chat-meta)/40 pt-3 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-(--chat-meta)">Team</dt>
              <dd className="flex min-w-0 items-baseline gap-1.5 text-right font-semibold wrap-anywhere">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-(--chat-meta)/40" style={{ background: color }} aria-hidden />
                {card.teamName}
              </dd>
            </div>
            {card.price !== null && (
              <div className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-(--chat-meta)">Price</dt>
                <dd className="text-xl leading-none font-black text-(--chat-accent)">{formatINR(card.price)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-(--chat-meta)">League</dt>
              <dd className="min-w-0 text-right font-medium wrap-anywhere">{card.leagueName}</dd>
            </div>
          </dl>

          <a
            href={`/leagues/${encodeURIComponent(card.leagueId)}`} target="_blank" rel="noopener noreferrer"
            className="mt-3 flex h-9 items-center justify-center gap-1.5 rounded-full bg-(--chat-accent)/12 text-sm font-semibold text-(--chat-accent) hover:bg-(--chat-accent)/20"
          >
            Open the league <ArrowUpRight className="h-4 w-4" />
          </a>
          <p className="mt-1.5 flex items-center justify-end gap-0.5 text-[11px] text-(--chat-meta)">{time}{status}</p>
        </div>
      </article>
    </div>
  );
}
