'use client';

import { useState } from 'react';
import { ArrowRight, Gavel, RotateCcw } from 'lucide-react';
import { auctionLimits } from '@/lib/auctionRules';
import { cn } from '@/lib/utils';
import Confetti from '@/components/Confetti';
import ScaledCard from './ScaledCard';
import SignInButton from './SignInButton';
import { PRACTICE_LOTS } from './samples';
import { ROLE_LABEL, rupees } from './format';

/* A playable auction in miniature. It prices bids with the same
   `auctionLimits` the real auction screen and the server use, so the "Max" a
   visitor runs into here is the rule their own league would get. */

const TEAMS = [
  { id: 'strikers', name: 'Strikers', color: '#d7263d' },
  { id: 'titans', name: 'Titans', color: '#1976c5' },
  { id: 'warriors', name: 'Warriors', color: '#e08a00' },
];
const BUDGET = 5000;
const BASE_PRICE = 500;
const BID_STEP = 500;
/** Two each: as many places as there are lots, so every lot has a possible buyer. */
const SQUAD_SIZE = PRACTICE_LOTS.length / TEAMS.length;

interface Outcome {
  /** Null when the player went unsold. */
  teamId: string | null;
  price: number;
}

interface AuctionState {
  /** One per finished lot, in order. Purses and squads are derived from it. */
  outcomes: Outcome[];
  bid: { teamId: string; price: number } | null;
  /** The hammer is down and the last outcome is on show. */
  settled: boolean;
}

const START: AuctionState = { outcomes: [], bid: null, settled: false };

const teamName = (id: string) => TEAMS.find((t) => t.id === id)?.name ?? '';

function squadOf(teamId: string, outcomes: Outcome[]) {
  return outcomes.flatMap((o, i) =>
    o.teamId === teamId ? [{ name: PRACTICE_LOTS[i].player.name, price: o.price }] : []
  );
}

export default function PracticeAuction() {
  const [{ outcomes, bid, settled }, setState] = useState<AuctionState>(START);

  const lotIndex = settled ? outcomes.length - 1 : outcomes.length;
  const lot = PRACTICE_LOTS[lotIndex];
  const last = settled ? outcomes[lotIndex] : null;
  const finished = settled && outcomes.length === PRACTICE_LOTS.length;
  const ask = bid ? bid.price + BID_STEP : BASE_PRICE;

  function raise(teamId: string) {
    setState((s) => ({ ...s, bid: { teamId, price: ask } }));
  }
  function settle(outcome: Outcome) {
    setState((s) => ({ outcomes: [...s.outcomes, outcome], bid: null, settled: true }));
  }
  function advance() {
    if (finished) setState(START);
    else if (settled) setState((s) => ({ ...s, settled: false }));
    else settle(bid ?? { teamId: null, price: 0 });
  }

  const price = (last?.teamId ? last.price : bid?.price) ?? BASE_PRICE;
  let status = 'Base price. Tap a team to open the bidding.';
  if (finished) status = 'That was the last player. Here is how the squads finished.';
  else if (last) status = last.teamId ? `Sold to ${teamName(last.teamId)}.` : 'Unsold. No team raised a paddle.';
  else if (bid) status = `${teamName(bid.teamId)} have the highest bid.`;

  return (
    <div className="ld-practice">
      <div className="ld-practice-card">
        {last?.teamId && <Confetti key={lotIndex} />}
        <div key={lot.player.id} className="ld-deal relative">
          <ScaledCard card={lot} scaleVar="--practice" />
          {last && (
            <span className={cn('ld-stamp', !last.teamId && 'ld-stamp-unsold')} aria-hidden="true">
              {last.teamId ? 'Sold' : 'Unsold'}
            </span>
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-col p-5 sm:p-8 lg:p-10">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-[15px] text-muted-foreground">
              {lot.player.name}, {ROLE_LABEL[lot.player.role].toLowerCase()}
            </p>
            <p key={price} className="ld-display ld-tick mt-1 text-6xl tabular-nums text-(--ld-accent) sm:text-7xl">
              {rupees(price)}
            </p>
          </div>
          <p className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
            Player {lotIndex + 1} of {PRACTICE_LOTS.length}
          </p>
        </div>
        <p className="mt-3 min-h-12 text-[15px] sm:min-h-6" role="status">{status}</p>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
          {TEAMS.map((team) => {
            const squad = squadOf(team.id, outcomes);
            const limits = auctionLimits({
              budget: BUDGET,
              spent: squad.reduce((sum, p) => sum + p.price, 0),
              squadSize: squad.length,
              maxPlayers: SQUAD_SIZE,
              basePrice: BASE_PRICE,
            });
            const leading = bid?.teamId === team.id;
            const full = limits.slotsLeft === 0;
            const blocked = settled || leading || limits.maxBid < ask;
            let action = `Bid ${rupees(ask)}`;
            if (leading) action = 'Highest bid';
            else if (full) action = 'Squad full';
            else if (settled) action = 'Waiting';
            else if (limits.maxBid < ask) action = 'Over their max';

            return (
              <button
                key={team.id}
                type="button"
                // Not `disabled`: the team that just bid would drop keyboard focus.
                aria-disabled={blocked}
                onClick={() => { if (!blocked) raise(team.id); }}
                data-leading={leading || undefined}
                className="ld-paddle"
                style={{ '--team': team.color } as React.CSSProperties}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="ld-display text-xl">{team.name}</span>
                  <span className="flex gap-1" aria-label={`${squad.length} of ${SQUAD_SIZE} players signed`}>
                    {Array.from({ length: SQUAD_SIZE }, (_, i) => (
                      <span key={i} className="ld-slot" data-filled={i < squad.length || undefined} />
                    ))}
                  </span>
                </span>
                <span className="mt-2 block text-[13px] text-muted-foreground tabular-nums">
                  {rupees(limits.balance)} left{full ? '' : `, max ${rupees(limits.maxBid)}`}
                </span>
                {finished ? (
                  <span className="mt-3 block space-y-0.5 text-[13px]">
                    {squad.length === 0 && <span className="block">No signings</span>}
                    {squad.map((p) => (
                      <span key={p.name} className="flex justify-between gap-2">
                        <span className="truncate">{p.name}</span>
                        <span className="tabular-nums">{rupees(p.price)}</span>
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="ld-paddle-action">{action}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap gap-3 lg:mt-auto lg:pt-6">
          {/* One button throughout, so focus stays put from lot to lot. */}
          <button
            type="button"
            onClick={advance}
            className={cn('ld-btn flex-1 sm:flex-none', !settled && 'ld-btn-hammer')}
          >
            {finished ? <RotateCcw className="h-4 w-4" /> : !settled && <Gavel className="h-4 w-4" />}
            {finished ? 'Play again' : settled ? 'Next player' : bid ? `Sold for ${rupees(bid.price)}` : 'Mark unsold'}
            {settled && !finished && <ArrowRight className="h-4 w-4" />}
          </button>
          {finished && (
            <SignInButton className="ld-btn-ghost flex-1 sm:flex-none">Now run a real one</SignInButton>
          )}
        </div>
      </div>
    </div>
  );
}
