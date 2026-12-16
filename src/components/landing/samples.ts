import type { Player, PlayerRole } from '@/lib/types';
import type { ShowcaseCard } from '@/lib/landingShowcase';

/* Made-up players and teams, for the practice auction and for when there is no
   public league to draw from. Never mix these with real people's cards: a real
   name must not end up beside an invented price. */

export const SAMPLE_LEAGUE = 'Sunday Premier League';

function sampleCard(
  id: string,
  name: string,
  role: PlayerRole,
  bowlingType: Player['bowlingType'],
  templateId: string,
  cardStyle: string,
  photo = ''
): ShowcaseCard {
  const player: Player = {
    id,
    leagueId: 'preview',
    name,
    photo,
    battingType: 'Right-Hand Bat',
    bowlingType,
    role,
    isWicketKeeper: role === 'Wicket-Keeper Batter',
    creatorTokenHash: '',
    createdAt: '2026-01-10T00:00:00.000Z',
  };
  return {
    player,
    templateId,
    cardStyle,
    leagueId: '',
    leagueName: SAMPLE_LEAGUE,
    conductedBy: 'League Organiser',
    logoUrl: '',
    teamName: null,
    soldPrice: null,
  };
}

/** Stand-ins for the hero when no public league can be shown. */
export const SAMPLE_CARDS: ShowcaseCard[] = [
  sampleCard('sample-1', 'Arun Kumar', 'All-Rounder', 'Right-Arm Off-Spin', 'classic-green', 'spotlight'),
  sampleCard('sample-2', 'Sanju Thomas', 'Wicket-Keeper Batter', 'N/A', 'ocean-deep', 'spotlight'),
  sampleCard('sample-3', 'Vignesh Raj', 'Bowler', 'Right-Arm Fast', 'fiery-ember', 'spotlight'),
  sampleCard('sample-4', 'Nikhil Babu', 'Batter', 'N/A', 'golden-royale', 'spotlight'),
  sampleCard('sample-5', 'Febin Mathew', 'All-Rounder', 'Right-Arm Medium', 'sunset-dusk', 'spotlight'),
];

/** The practice auction's lots, each in a different card style. The faces
    are AI-generated: nobody real is being bid for. */
export const PRACTICE_LOTS: ShowcaseCard[] = [
  sampleCard('lot-1', 'Anoop Nair', 'All-Rounder', 'Right-Arm Off-Spin', 'ocean-deep', 'spotlight', '/landing/lot-1.webp'),
  sampleCard('lot-2', 'Jithin Varghese', 'Bowler', 'Right-Arm Fast', 'fiery-ember', 'foil', '/landing/lot-2.webp'),
  sampleCard('lot-3', 'Midhun Das', 'Batter', 'N/A', 'classic-green', 'spine', '/landing/lot-3.webp'),
  sampleCard('lot-4', 'Ebin Jose', 'Wicket-Keeper Batter', 'N/A', 'golden-royale', 'medallion', '/landing/lot-4.webp'),
  sampleCard('lot-5', 'Sreejith Pillai', 'Bowler', 'Right-Arm Medium', 'sunset-dusk', 'broadcast', '/landing/lot-5.webp'),
  sampleCard('lot-6', 'Akhil Mohan', 'All-Rounder', 'Right-Arm Medium', 'classic-green', 'scoreboard', '/landing/lot-6.webp'),
];
