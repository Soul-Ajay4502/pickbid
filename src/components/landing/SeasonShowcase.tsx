'use client';

import { useRef, useState } from 'react';
import { Check } from 'lucide-react';

export interface SeasonStage {
  id: string;
  when: string;
  title: string;
  body: string;
  points: string[];
  /** Rendered on the server and passed through. */
  visual: React.ReactNode;
}

/**
 * The season in one screen's worth of page: pick a stage, see that part of the
 * app. Every panel is in the HTML and only hidden, so crawlers read them all.
 */
export default function SeasonShowcase({ stages }: { stages: SeasonStage[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent) {
    const last = stages.length - 1;
    const next = {
      ArrowRight: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="ld-season">
      <div role="tablist" aria-label="Stages of a season" className="ld-tabs" onKeyDown={onKeyDown}>
        {stages.map((s, i) => (
          <button
            key={s.id}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`season-tab-${s.id}`}
            aria-controls={`season-${s.id}`}
            aria-selected={i === active}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className="ld-tab ld-display"
          >
            {s.when}
          </button>
        ))}
      </div>
      {stages.map((s, i) => (
        <div
          key={s.id}
          role="tabpanel"
          id={`season-${s.id}`}
          aria-labelledby={`season-tab-${s.id}`}
          hidden={i !== active}
          className="ld-season-panel"
        >
          <div className="ld-season-text">
            <h3 className="ld-display text-3xl sm:text-4xl">{s.title}</h3>
            <p className="mt-4 max-w-md text-[17px] leading-relaxed text-muted-foreground">{s.body}</p>
            <ul className="mt-6 space-y-3">
              {s.points.map((p) => (
                <li key={p} className="flex items-start gap-3 text-[15px]">
                  <Check className="mt-0.5 h-4.5 w-4.5 shrink-0 text-(--ld-accent)" strokeWidth={2.6} />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="ld-season-visual">{s.visual}</div>
        </div>
      ))}
    </div>
  );
}
