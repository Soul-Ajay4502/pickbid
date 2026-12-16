import type { PlayerRole } from '@/lib/types';

export const ROLE_LABEL: Record<PlayerRole, string> = {
  Batter: 'Batter',
  Bowler: 'Bowler',
  'All-Rounder': 'All-rounder',
  'Wicket-Keeper Batter': 'Wicket-keeper',
};

export function rupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}
