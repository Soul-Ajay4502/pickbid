/**
 * Everything the activity log can record, and how each entry reads. Safe to
 * import from client components; writing entries is `activityLog.ts`.
 *
 * Action ids are stored in `user_activity.action`, so never rename or reuse one.
 * The part before the dot is its group, which the console filters on. The text
 * is followed by the entry's subject and league: "Added a team · Royals".
 */
export const ACTIVITY_ACTIONS = {
  'account.created':              'Created their account',
  'account.signed_in':            'Signed in',
  'account.profile_updated':      'Updated their profile',
  'account.visibility_changed':   'Changed their account visibility',
  'account.support_message':      'Messaged Pickbid Support',

  'league.created':               'Created a league',
  'league.cloned':                'Cloned a league',
  'league.settings_updated':      'Changed league settings',
  'league.certificates_released': 'Released certificates',
  'league.certificates_held':     'Withdrew certificates',
  'league.hub_updated':           'Updated the Tournament Hub',
  'league.deleted':               'Deleted a league',
  'league.co_organizer_added':    'Added a co-organizer',
  'league.co_organizer_removed':  'Removed a co-organizer',
  'league.team_added':            'Added a team',
  'league.team_updated':          'Edited a team',
  'league.team_removed':          'Removed a team',
  'league.official_added':        'Added a team official',
  'league.official_updated':      'Edited a team official',
  'league.official_removed':      'Removed a team official',
  'league.sponsor_added':         'Added a sponsor',
  'league.sponsor_updated':       'Edited a sponsor',
  'league.sponsor_removed':       'Removed a sponsor',
  'league.award_added':           'Added an award',
  'league.award_updated':         'Edited an award',
  'league.award_removed':         'Removed an award',
  'league.ledger_saved':          'Saved the ledger',
  'league.ledger_deleted':        'Deleted the ledger',

  'player.joined':                'Joined a league',
  'player.added':                 'Added a player',
  'player.imported':              'Imported players',
  'player.updated':               'Edited a player card',
  'player.removed':               'Deleted a player card',
  'player.fee_received':          'Marked a fee received',
  'player.fee_unmarked':          'Unmarked a fee',

  'auction.sold':                 'Sold a player',
  'auction.unsold':               'Called a player unsold',
  'auction.result_changed':       'Changed an auction result',
  'auction.reset':                'Reset the auction',

  'match.created':                'Added a match',
  'match.fixtures_generated':     'Generated fixtures',
  'match.stage_changed':          'Changed a match’s stage',
  'match.teams_set':              'Set a knockout match’s teams',
  'match.deleted':                'Deleted a match',
  'match.scoring_started':        'Started scoring a match',
  'match.completed':              'Finished scoring a match',
  'match.scorecard_deleted':      'Deleted a scorecard',
} as const;

export type ActivityAction = keyof typeof ACTIVITY_ACTIONS;

/** An entry's text. Falls back to the raw id if a newer deploy wrote one this build doesn't know. */
export function activityText(action: string): string {
  return (ACTIVITY_ACTIONS as Record<string, string>)[action] ?? action;
}
