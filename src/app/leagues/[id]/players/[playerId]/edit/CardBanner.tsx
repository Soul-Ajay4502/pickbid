'use client';

import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import PosterPhoto from '@/components/broadcast/PosterPhoto';
import type { CardDraft } from '@/components/PlayerForm';

/**
 * The card editor's header: a night band with the player's photo (the form's
 * photo button laid on it), their name in display type under the league's
 * gold strap, and how they play — all drawn live from the form. Full-bleed
 * photo with the name over it on a phone; photo beside the name from `lg` up,
 * where the page's actions ride in the band too.
 */
export default function CardBanner({ draft, placeholderName, leagueName, teamColor, photoButton, onBack, actions }: {
  draft: CardDraft;
  /** Shown while the name field is empty. */
  placeholderName: string;
  leagueName?: string;
  /** The team the card was sold to, if any — drawn as the band's top edge. */
  teamColor?: string;
  photoButton: ReactNode;
  onBack: () => void;
  /** Cancel and save, shown in the band from `lg` up. */
  actions: ReactNode;
}) {
  const name = draft.name.trim() || placeholderName;
  const tags = [
    draft.role,
    draft.battingType,
    draft.bowlingType === 'N/A' ? '' : draft.bowlingType,
    draft.isWicketKeeper ? 'Wicket-keeper' : '',
  ].filter(Boolean);

  return (
    <section
      className="bg-(--tm-night) text-white"
      style={teamColor ? { borderTop: `3px solid ${teamColor}` } : undefined}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex min-h-14 items-center justify-between gap-3 pt-1 lg:pt-4">
          <button
            type="button"
            onClick={onBack}
            className="group inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm text-white/70 transition-colors hover:text-white"
          >
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
            Back to League
          </button>
          <div className="hidden shrink-0 gap-2 lg:flex">{actions}</div>
        </div>

        <div className="lg:mt-3 lg:flex lg:items-end lg:gap-9">
          <div className="relative -mx-4 grid h-72 overflow-hidden bg-white/5 sm:-mx-6 lg:mx-0 lg:h-80 lg:w-64 lg:shrink-0 lg:rounded-t-2xl">
            <PosterPhoto photo={draft.photo || null} name={name} width={640} height={800} initialsClassName="pt-14 text-8xl" />
            {/* Lets the name read over the photo on a phone */}
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-(--tm-night) to-transparent lg:hidden" />
            <div className="absolute right-3 top-3">{photoButton}</div>
          </div>

          <div className="relative -mt-24 min-w-0 pb-6 lg:mt-0 lg:flex-1 lg:pb-10">
            {leagueName && (
              <p className="tm-strap-tag tm-display w-fit max-w-full truncate bg-(--tm-gold) py-1 pl-3 pr-6 text-xs uppercase tracking-[0.1em] text-(--tm-gold-ink)">
                {leagueName} · Edit card
              </p>
            )}
            <h1 className="tm-display mt-3 break-words text-4xl uppercase leading-[0.95] sm:text-5xl lg:text-7xl">{name}</h1>
            <ul className="mt-4 flex flex-wrap gap-2">
              {tags.map((t) => (
                <li key={t} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90 lg:text-sm">{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
