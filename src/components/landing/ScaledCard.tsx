import PlayerCard from '@/components/PlayerCard';
import type { ShowcaseCard } from '@/lib/landingShowcase';

/* `PlayerCard`'s own size. Duplicated rather than imported: the component is a
   client module, and a constant imported from one into a server component
   arrives as a client reference, not a number. Keep in step with CARD_W/H. */
const CARD_W = 340;
const CARD_H = 481;

/**
 * The real `PlayerCard`, shrunk. `scaleVar` names a CSS custom property set by
 * the parent, so one card can take different sizes per breakpoint. The box is
 * sized to the scaled card so layout around it stays honest.
 */
export default function ScaledCard({
  card,
  scaleVar,
  priority,
}: {
  card: ShowcaseCard;
  scaleVar: string;
  priority?: boolean;
}) {
  return (
    <div
      style={{
        width: `calc(${CARD_W}px * var(${scaleVar}))`,
        height: `calc(${CARD_H}px * var(${scaleVar}))`,
      }}
    >
      <div
        style={{
          width: CARD_W,
          height: CARD_H,
          transform: `scale(var(${scaleVar}))`,
          transformOrigin: 'top left',
        }}
      >
        <PlayerCard
          player={card.player}
          templateId={card.templateId}
          cardStyle={card.cardStyle}
          leagueName={card.leagueName}
          conductedBy={card.conductedBy}
          logoUrl={card.logoUrl}
          priority={priority}
        />
      </div>
    </div>
  );
}
