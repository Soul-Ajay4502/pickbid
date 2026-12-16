'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { ShowcaseCard } from '@/lib/landingShowcase';
import { getTemplate } from '@/lib/templates';
import { cn } from '@/lib/utils';
import ScaledCard from './ScaledCard';
import { ROLE_LABEL, rupees } from './format';

const LOT_MS = 5000;

/**
 * The hero's auction stage: a ring of cards with one in the light. Cards are
 * placed by `data-pos` in landing.css, so moving on is one state change and the
 * browser animates the rest. The stage lights take the front card's own accent
 * colour.
 *
 * The first card is server-rendered in place, at full opacity: it is one of the
 * page's largest paints.
 */
export default function HeroStage({ cards, real }: { cards: ShowcaseCard[]; real: boolean }) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);
  // Hovering or tabbing onto the stage holds the lot without flipping the button.
  const held = useRef(false);

  const step = (by: number) => setActive((i) => (i + by + cards.length) % cards.length);

  useEffect(() => {
    if (!playing || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      const onScreen = (stageRef.current?.getBoundingClientRect().bottom ?? 0) > 0;
      if (held.current || document.hidden || !onScreen) return;
      setActive((i) => (i + 1) % cards.length);
    }, LOT_MS);
    return () => clearInterval(timer);
  }, [playing, cards.length]);

  // Tilt is written straight to CSS variables: re-rendering five cards on every
  // pointer move would drop frames.
  function tilt(x: number, y: number) {
    stageRef.current?.style.setProperty('--tilt-x', x.toFixed(3));
    stageRef.current?.style.setProperty('--tilt-y', y.toFixed(3));
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    tilt((e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / box.height - 0.5);
  }

  const front = cards[active];
  const sold = front.soldPrice && front.teamName;

  return (
    <div
      ref={stageRef}
      className="ld-stage"
      style={{ '--lot-rgb': getTemplate(front.templateId).accentRgb } as React.CSSProperties}
      onPointerMove={onPointerMove}
      onMouseEnter={() => { held.current = true; }}
      onMouseLeave={() => { held.current = false; tilt(0, 0); }}
      onFocus={() => { held.current = true; }}
      onBlur={() => { held.current = false; }}
    >
      <div className="ld-beam ld-beam-left" aria-hidden="true" />
      <div className="ld-beam ld-beam-right" aria-hidden="true" />
      <div className="ld-podium" aria-hidden="true" />

      <div className="ld-ring">
        {cards.map((card, i) => {
          const pos = (i - active + cards.length) % cards.length;
          return (
            <div
              key={card.player.id}
              className="ld-lot"
              // Signed distance from the front, so the ring closes behind it.
              data-pos={pos > cards.length / 2 ? pos - cards.length : pos}
              aria-hidden={pos !== 0}
              // A shortcut for the mouse; the buttons below do the same job.
              onClick={pos === 0 ? undefined : () => setActive(i)}
            >
              <ScaledCard card={card} scaleVar="--lot" priority={i === 0} />
            </div>
          );
        })}
      </div>

      <div className="ld-lower-third">
        <div key={active} className="ld-strap">
          <p className={cn('ld-strap-tag', !sold && 'ld-strap-tag-plain')}><span>{sold ? 'Sold' : 'Player'}</span></p>
          <div className="ld-strap-name">
            <p className="ld-display truncate text-xl sm:text-2xl">{front.player.name}</p>
            <p className="truncate text-[13px] text-white/80">
              {sold ? `To ${front.teamName}, ${front.leagueName}` : front.leagueName}
            </p>
          </div>
          <p className="ld-strap-price ld-display tabular-nums">
            <span>{sold ? rupees(front.soldPrice!) : ROLE_LABEL[front.player.role]}</span>
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-center gap-1">
        <button type="button" className="ld-stage-btn" onClick={() => step(-1)} aria-label="Previous card">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          className="ld-stage-btn motion-reduce:hidden"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause the cards' : 'Play the cards'}
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button type="button" className="ld-stage-btn" onClick={() => step(1)} aria-label="Next card">
          <ChevronRight className="h-5 w-5" />
        </button>
        {real && <p className="ml-2 text-[13px] text-foreground/80">Real players, real prices</p>}
      </div>
    </div>
  );
}
