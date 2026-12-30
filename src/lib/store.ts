import { createHash } from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import { Op, QueryTypes, UniqueConstraintError, type Transaction } from 'sequelize';
import { sequelize } from './db';
import { UserModel, LeagueModel, PlayerModel, TeamModel, MatchModel, MatchScorecardModel, TeamOfficialModel, AuctionLiveModel, AuctionChangeModel, SponsorModel, LeagueAwardModel, LeagueCoOrganizerModel, LeagueLedgerModel, BroadcastModel } from './models';
import { hasOpenSlot, matchNumbers, openSlotLabel, resolveMatchTeams } from './bracket';
import { bindSlot } from './fixtures/slots';
import { calcStandings } from './standings';
import { EARLY_ADOPTER_CUTOFF, BADGES } from './badges';
import { CARD_TEMPLATES } from './templates';
import { toCardStyleId } from './cardStyles';
import { toCertificateStyleId } from './certificateStyles';
import { playerNameKey, localPhoneDigits, formatINR } from './utils';
import { auctionLimits, reserveRuleMessage, squadLimits, validSquadRange } from './auctionRules';
import { LIVE_AUCTION_TTL_MS, ADMIN_TOTAL_KEYS } from './types';
import { deriveTournamentStatus, tournamentSlugBase } from './tournament';
import type { MatchScoreSummary, MatchSetup, PlayerMatchLine, ScoredMatchLines, ScoringEvent } from './scoring';
import type { AwardInput } from './awardInput';
import type { ActivityAction } from './activity';
import type { AccountDeletionPreview, Broadcast, SoldMessageCard, ChatMessage, ChatThreadPage, ConversationKind, ConversationStatus, ConversationSummary, HubSection, MatchStage, AuctionChange, MatchScorecard, MatchCentre, BadgeTier, EarnedBadge, StoredRewardMetrics, IdProofType, PlayerDocuments, LeagueUserCandidate, League, LeagueOverview, LeagueTopBuy, Player, Team, Match, UserProfile, TeamOfficial, LiveAuctionState, LiveAuctionSummary, TopBid, PlatformStats, Sponsor, LeagueAward, CoOrganizer, LeagueLedger, LeagueCertificate, ProfileSeason, PublicLeagueView, PublicPlayer, PublicTeam, PublicMatch, PublicStanding, AdminOverview, AdminLeagueRow, AdminUserRow, AdminTrendPoint, AdminTotals, AdminSplitKey, AdminActivityRow, AdminListQuery, AdminPage, AdminLeagueFilter, AdminLeagueSort, AdminUserFilter, AdminUserSort, AdminActivityFilter, AdminActivitySort, AdminUserActivityRow, AdminUserActivityFilter, AdminUserActivitySort, AdminEngagement, AdminEngagementPoint } from './types';

// ── Helpers ───────────────────────────────────────────────────────────────────

function toLeague(row: LeagueModel): League {
  return {
    id:           row.id,
    name:         row.name,
    totalPlayers: row.totalPlayers,
    conductedBy:  row.conductedBy,
    creatorId:    row.creatorId!,
    templateId:   row.templateId ?? 'classic-green',
    cardStyle:    toCardStyleId(row.cardStyle),
    logoUrl:      row.logoUrl ?? '',
    isPublic:     row.isPublic ?? false,
    joinCode:     row.joinCode ?? null,
    registrationClosed: row.registrationClosed ?? false,
    pickPreference: (row.pickPreference as League['pickPreference']) ?? null,
    certificatesReleasedAt: row.certificatesReleasedAt?.toISOString() ?? null,
    certificateStyle: toCertificateStyleId(row.certificateStyle),
    idProofRequired: row.idProofRequired ?? false,
    paymentProofRequired: row.paymentProofRequired ?? false,
    rosterVisibleToPlayers: row.rosterVisibleToPlayers ?? true,
    playersCanDeleteCards: row.playersCanDeleteCards ?? true,
    basePrice:    row.basePrice ?? null,
    minSquadSize: row.minSquadSize ?? null,
    maxSquadSize: row.maxSquadSize ?? null,
    slug:         row.slug,
    shortName:    row.shortName ?? null,
    season:       row.season ?? null,
    description:  row.description ?? null,
    venue:        row.venue ?? null,
    startDate:    row.startDate ?? null,
    endDate:      row.endDate ?? null,
    auctionAt:    row.auctionAt?.toISOString() ?? null,
    overs:        row.overs ?? null,
    ballType:     row.ballType ?? null,
    coverUrl:     row.coverUrl ?? null,
    hubHiddenSections: (row.hubHiddenSections as HubSection[] | null) ?? [],
    createdAt:    row.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

/**
 * The hash a `Player` carries in place of its `creatorToken`. The raw token is
 * never mapped onto a domain object, so no response can leak it. Same digest as
 * `hashCardToken` in utils.ts, which browsers use to recognise their own cards.
 */
export function cardTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function toPlayer(row: PlayerModel): Player {
  return {
    id:             row.id,
    leagueId:       row.leagueId!,
    userId:         row.userId ?? null,
    name:           row.name,
    photo:          row.photo ?? '',
    battingType:    row.battingType as Player['battingType'],
    bowlingType:    row.bowlingType as Player['bowlingType'],
    role:           row.role as Player['role'],
    isWicketKeeper: row.isWicketKeeper ?? false,
    creatorTokenHash: cardTokenHash(row.creatorToken),
    contactNumber:  row.contactNumber ?? null,
    paymentProofUrl: row.paymentProofUrl ?? null,
    teamId:         row.teamId ?? null,
    soldPrice:      row.soldPrice ?? null,
    isUnsold:       row.isUnsold ?? false,
    isIcon:         row.isIcon ?? false,
    preAssignedRole: row.preAssignedRole ?? null,
    statsMatches:   row.statsMatches ?? null,
    statsRuns:      row.statsRuns ?? null,
    statsWickets:   row.statsWickets ?? null,
    statsAverage:   row.statsAverage ?? null,
    statsSR:        row.statsSR ?? null,
    createdAt:      row.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

function toTeam(row: TeamModel, league: Pick<League, 'minSquadSize' | 'maxSquadSize'>): Team {
  return {
    id:         row.id,
    leagueId:   row.leagueId!,
    name:       row.name,
    colorHex:   row.colorHex ?? '#22c55e',
    budget:     row.budget ?? 10000000,
    ...squadLimits(row.maxPlayers ?? 11, league),
    logoUrl:    row.logoUrl ?? '',
    createdAt:  row.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

function toMatch(row: MatchModel): Match {
  return {
    id:            row.id,
    leagueId:      row.leagueId!,
    team1Id:       row.team1Id,
    team2Id:       row.team2Id,
    team1Score:    row.team1Score ?? null,
    team2Score:    row.team2Score ?? null,
    winnerTeamId:  row.winnerTeamId ?? null,
    matchDate:     row.matchDate ?? null,
    stage:         (row.stage as MatchStage | null) ?? null,
    createdAt:     row.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

function toProfile(row: UserModel): UserProfile | null {
  if (!row.profileCompleted) return null;
  return {
    userId:         row.id,
    name:           row.name ?? '',
    photo:          row.photo ?? '',
    battingType:    (row.battingType ?? 'Right-Hand Bat') as UserProfile['battingType'],
    bowlingType:    (row.bowlingType ?? 'N/A')            as UserProfile['bowlingType'],
    role:           (row.role ?? 'Batter')                as UserProfile['role'],
    isWicketKeeper: row.isWicketKeeper ?? false,
    contactNumber:  row.contactNumber ?? null,
    idProofType:    (row.idProofType ?? null) as UserProfile['idProofType'],
    idProofUrl:     row.idProofUrl ?? null,
    profilePublic:  row.profilePublic ?? true,
    updatedAt:      row.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
}

async function ensureUser(id: string, email: string): Promise<void> {
  await UserModel.findOrCreate({ where: { id }, defaults: { id, email } });
}

function generateJoinCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

/**
 * A Tournament Hub slug for a league called `name` that no league has yet:
 * the name's slug, or that with `-2`, `-3`… when it's taken. Two leagues
 * created with the same name at the same instant can still race to one slug —
 * the unique index refuses the second, and `withFreshSlug` retries it.
 */
export async function uniqueLeagueSlug(name: string, transaction?: Transaction): Promise<string> {
  const base = tournamentSlugBase(name);
  // `slugify` emits only [a-z0-9-], so the base can't smuggle in a LIKE wildcard
  const rows = await LeagueModel.findAll({
    where: { slug: { [Op.or]: [base, { [Op.like]: `${base}-%` }] } },
    attributes: ['slug'],
    raw: true,
    transaction,
  });
  const taken = new Set(rows.map((r) => r.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** A write refused by the unique index on `leagues.slug`. */
export function isSlugConflict(error: unknown): boolean {
  return error instanceof UniqueConstraintError
    && (Object.keys(error.fields ?? {}).some((f) => f.includes('slug')) || /slug/.test(error.parent?.message ?? ''));
}

/** Runs a create with a fresh slug, retrying when a concurrent create took it first. */
async function withFreshSlug<T>(name: string, create: (slug: string) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await create(await uniqueLeagueSlug(name));
    } catch (error) {
      if (attempt >= 2 || !isSlugConflict(error)) throw error;
    }
  }
}

/** Whether another league already answers at `/tournaments/{slug}`. */
export async function isLeagueSlugTaken(slug: string, exceptLeagueId: string): Promise<boolean> {
  const row = await LeagueModel.findOne({ where: { slug, id: { [Op.ne]: exceptLeagueId } }, attributes: ['id'] });
  return row !== null;
}

export async function getLeagueBySlug(slug: string): Promise<League | null> {
  const row = await LeagueModel.findOne({ where: { slug } });
  return row ? toLeague(row) : null;
}

// ── Leagues ───────────────────────────────────────────────────────────────────

export async function getLeague(id: string): Promise<League | null> {
  const row = await LeagueModel.findByPk(id);
  return row ? toLeague(row) : null;
}

export async function getLeaguesByCreator(creatorId: string): Promise<League[]> {
  const rows = await LeagueModel.findAll({ where: { creatorId }, order: [['createdAt', 'DESC']] });
  return rows.map(toLeague);
}

export async function getLeaguesJoinedByUser(userId: string): Promise<League[]> {
  const playerRows = await PlayerModel.findAll({
    where: { userId },
    attributes: ['leagueId'],
    group: ['leagueId'],
  });
  const leagueIds = playerRows.map((p) => p.leagueId!);
  if (leagueIds.length === 0) return [];
  const rows = await LeagueModel.findAll({
    where: { id: { [Op.in]: leagueIds }, creatorId: { [Op.ne]: userId } },
    order: [['createdAt', 'DESC']],
  });
  return rows.map(toLeague);
}

export async function getPublicLeagues(limit = 50): Promise<League[]> {
  const rows = await LeagueModel.findAll({
    where: { isPublic: true },
    order: [['createdAt', 'DESC']],
    limit,
  });
  return rows.map(toLeague);
}

/**
 * Public leagues whose hub has something on it: a team or a fixture. Only
 * these go in the sitemap. A hub that is still taking registrations is the
 * overview template and little else, and its overview stays noindexed until
 * it fills (see the hub page's metadata), so listing it would contradict that.
 */
export async function getIndexablePublicLeagues(limit = 50): Promise<League[]> {
  const rows = await LeagueModel.findAll({
    where: {
      isPublic: true,
      [Op.and]: sequelize.literal(
        `(EXISTS (SELECT 1 FROM teams t WHERE t.league_id = "LeagueModel"."id")
          OR EXISTS (SELECT 1 FROM matches m WHERE m.league_id = "LeagueModel"."id"))`,
      ),
    },
    order: [['createdAt', 'DESC']],
    limit,
  });
  return rows.map(toLeague);
}

/**
 * Assembles the server-rendered public view of a league, or null when the
 * league doesn't exist or its organizer has not marked it public.
 *
 * This is the *only* path by which league content reaches an unauthenticated
 * page, so it maps every field explicitly onto the narrow `Public*` types
 * instead of spreading rows. `creatorToken`, `contactNumber`, `userId`,
 * `creatorId` and `joinCode` are never read here, and the ledger is not
 * fetched at all — it stays members-only even for a public league.
 */
export async function getPublicLeagueView(id: string): Promise<PublicLeagueView | null> {
  const league = await getLeague(id);
  if (!league || !league.isPublic) return null;
  return buildPublicLeagueView(league);
}

/**
 * The same view for the league at `/tournaments/{slug}` — what the Tournament
 * Hub renders. Null for no such league *or* a private one, so the hub can't be
 * used to learn which slugs exist.
 */
export async function getPublicLeagueViewBySlug(slug: string): Promise<PublicLeagueView | null> {
  const league = await getLeagueBySlug(slug);
  if (!league || !league.isPublic) return null;
  return buildPublicLeagueView(league);
}

async function buildPublicLeagueView(league: League): Promise<PublicLeagueView> {
  const id = league.id;
  const [players, teams, officials, matches, sponsors, liveAuction] = await Promise.all([
    getPlayers(id),
    getTeams(id, league),
    getOfficials(id),
    getMatches(id),
    getSponsors(id),
    getAuctionLiveSummary(id),
  ]);

  const toPublicPlayer = (p: Player): PublicPlayer => ({
    id:             p.id,
    name:           p.name,
    photo:          p.photo,
    role:           p.role,
    battingType:    p.battingType,
    bowlingType:    p.bowlingType,
    isWicketKeeper: p.isWicketKeeper,
    isIcon:         p.isIcon ?? false,
    preAssignedRole: p.preAssignedRole ?? null,
    teamId:         p.teamId ?? null,
    soldPrice:      p.soldPrice ?? null,
    statsMatches:   p.statsMatches ?? null,
    statsRuns:      p.statsRuns ?? null,
    statsWickets:   p.statsWickets ?? null,
    statsAverage:   p.statsAverage ?? null,
    statsSR:        p.statsSR ?? null,
    createdAt:      p.createdAt,
  });

  const officialsByTeam = new Map<string, PublicTeam['officials']>();
  for (const o of officials) {
    const list = officialsByTeam.get(o.teamId) ?? [];
    list.push({ id: o.id, name: o.name, role: o.role, photo: o.photo });
    officialsByTeam.set(o.teamId, list);
  }

  const publicTeams: PublicTeam[] = teams.map((team) => {
    // Icon players carry a teamId without a sold price, so they belong to the
    // squad but contribute nothing to spend.
    const squad = players.filter((p) => p.teamId === team.id);
    return {
      id:         team.id,
      name:       team.name,
      colorHex:   team.colorHex,
      logoUrl:    team.logoUrl,
      budget:     team.budget,
      minPlayers: team.minPlayers,
      maxPlayers: team.maxPlayers,
      spent:      squad.reduce((sum, p) => sum + (p.soldPrice ?? 0), 0),
      players:    squad
        .slice()
        .sort((a, b) => (b.soldPrice ?? 0) - (a.soldPrice ?? 0))
        .map(toPublicPlayer),
      officials:  officialsByTeam.get(team.id) ?? [],
    };
  });

  const soldPlayers = players
    .filter((p) => p.teamId && (p.soldPrice ?? 0) > 0)
    .sort((a, b) => (b.soldPrice ?? 0) - (a.soldPrice ?? 0))
    .map(toPublicPlayer);
  const unsoldPlayers = players.filter((p) => p.isUnsold).map(toPublicPlayer);
  const availablePlayers = players
    .filter((p) => !p.teamId && !p.isUnsold)
    .map(toPublicPlayer);

  const teamNameById = new Map(teams.map((t) => [t.id, t.name]));
  const teamColorById = new Map(teams.map((t) => [t.id, t.colorHex]));
  const numbers = matchNumbers(matches);
  const publicMatches: PublicMatch[] = matches.map((m) => ({
    id:             m.id,
    team1Id:        m.team1Id,
    team2Id:        m.team2Id,
    team1Name:      teamNameById.get(m.team1Id) ?? openSlotLabel(m.team1Id, numbers) ?? 'Unknown team',
    team2Name:      teamNameById.get(m.team2Id) ?? openSlotLabel(m.team2Id, numbers) ?? 'Unknown team',
    team1Color:     teamColorById.get(m.team1Id) ?? '#64748b',
    team2Color:     teamColorById.get(m.team2Id) ?? '#64748b',
    team1Score:     m.team1Score,
    team2Score:     m.team2Score,
    winnerTeamId:   m.winnerTeamId,
    winnerTeamName: m.winnerTeamId ? teamNameById.get(m.winnerTeamId) ?? null : null,
    matchDate:      m.matchDate,
    stage:          m.stage,
    createdAt:      m.createdAt,
    played:         !!(m.team1Score || m.team2Score || m.winnerTeamId),
    scoring:        m.scoring ?? null,
  }));

  const standings: PublicStanding[] = calcStandings(teams, matches).map((s) => ({
    teamId:   s.team.id,
    teamName: s.team.name,
    colorHex: s.team.colorHex,
    played:   s.played,
    won:      s.won,
    lost:     s.lost,
    tied:     s.tied,
    points:   s.points,
    nrr:      s.nrr,
  }));

  // "Complete" means the auction ran and left nobody waiting to be called.
  const auctionStatus: PublicLeagueView['auctionStatus'] =
    soldPlayers.length === 0 ? 'not-started'
      : availablePlayers.length > 0 ? 'in-progress'
      : 'complete';

  return {
    id:                 league.id,
    name:               league.name,
    conductedBy:        league.conductedBy,
    logoUrl:            league.logoUrl,
    templateId:         league.templateId,
    cardStyle:          league.cardStyle,
    totalPlayers:       league.totalPlayers,
    registrationClosed: league.registrationClosed,
    createdAt:          league.createdAt,
    slug:               league.slug,
    shortName:          league.shortName,
    season:             league.season,
    description:        league.description,
    venue:              league.venue,
    startDate:          league.startDate,
    endDate:            league.endDate,
    auctionAt:          league.auctionAt,
    overs:              league.overs,
    ballType:           league.ballType,
    coverUrl:           league.coverUrl,
    hubHiddenSections:  league.hubHiddenSections,
    teams:              publicTeams,
    soldPlayers,
    unsoldPlayers,
    availablePlayers,
    matches:            publicMatches,
    standings,
    sponsors:           sponsors.map((s) => ({
      id: s.id, name: s.name, logoUrl: s.logoUrl, website: s.website,
    })),
    auctionStatus,
    liveAuction,
    registeredPlayers:  players.length,
    totalSpend:         soldPlayers.reduce((sum, p) => sum + (p.soldPrice ?? 0), 0),
  };
}

export async function getLeagueByJoinCode(joinCode: string): Promise<League | null> {
  const row = await LeagueModel.findOne({ where: { joinCode: joinCode.toUpperCase() } });
  return row ? toLeague(row) : null;
}

export async function createLeague(data: {
  name: string;
  totalPlayers: number;
  conductedBy: string;
  creatorId: string;
  creatorEmail: string;
  templateId?: string;
  logoUrl?: string;
  isPublic?: boolean;
  pickPreference?: League['pickPreference'];
  idProofRequired?: boolean;
  paymentProofRequired?: boolean;
  rosterVisibleToPlayers?: boolean;
  playersCanDeleteCards?: boolean;
}): Promise<League> {
  await ensureUser(data.creatorId, data.creatorEmail);
  const joinCode = data.isPublic ? generateJoinCode() : null;
  // Every league gets its Tournament Hub address the moment it exists
  const row = await withFreshSlug(data.name, (slug) => LeagueModel.create({
    id:           uuidv4(),
    slug,
    name:         data.name,
    totalPlayers: data.totalPlayers,
    conductedBy:  data.conductedBy,
    creatorId:    data.creatorId,
    templateId:   data.templateId ?? 'classic-green',
    logoUrl:      data.logoUrl ?? '',
    isPublic:     data.isPublic ?? false,
    joinCode,
    pickPreference: data.pickPreference ?? null,
    idProofRequired: data.idProofRequired ?? false,
    paymentProofRequired: data.paymentProofRequired ?? false,
    // Permissive by default — an organizer opts *into* a closed roster
    rosterVisibleToPlayers: data.rosterVisibleToPlayers ?? true,
    playersCanDeleteCards: data.playersCanDeleteCards ?? true,
  }));
  return toLeague(row);
}

/**
 * Generic league-settings update. `certificatesReleasedAt` is deliberately not
 * updatable here — it's a timestamp the app stamps rather than a value callers
 * supply, so it goes through `setCertificatesReleased` instead.
 */
export async function updateLeague(
  id: string,
  data: Partial<Omit<League, 'id' | 'creatorId' | 'createdAt' | 'certificatesReleasedAt'>>
): Promise<League | null> {
  // The domain type carries the auction time as ISO text; the column is a timestamp
  const { auctionAt, ...rest } = data;
  const values: Partial<Omit<League, 'id' | 'creatorId' | 'createdAt' | 'certificatesReleasedAt' | 'auctionAt'>> & { auctionAt?: Date | null } = {
    ...rest,
    ...(auctionAt !== undefined ? { auctionAt: auctionAt ? new Date(auctionAt) : null } : {}),
  };
  if (values.minSquadSize !== undefined || values.maxSquadSize !== undefined) {
    return sequelize.transaction(async (transaction) => {
      const row = await LeagueModel.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!row) return null;
      const min = values.minSquadSize ?? row.minSquadSize;
      const max = values.maxSquadSize ?? row.maxSquadSize;
      if (typeof max !== 'number' || !validSquadRange(min, max)) throw new AuctionRuleError('Squad sizes must be whole numbers: 11 ≤ minimum ≤ maximum ≤ 100');
      const [overfull] = await sequelize.query<{ name: string; count: number }>(
        `SELECT t.name, count(p.id)::int AS count
           FROM teams t JOIN players p ON p.team_id = t.id
          WHERE t.league_id = :id
          GROUP BY t.id HAVING count(p.id) > :max LIMIT 1`,
        { replacements: { id, max }, type: QueryTypes.SELECT, transaction },
      );
      if (overfull) throw new AuctionRuleError(`${overfull.name} already has ${overfull.count} players — maximum cannot be lower`);
      if (values.isPublic && !row.joinCode) values.joinCode = generateJoinCode();
      await row.update(values, { transaction });
      return toLeague(row);
    });
  }
  const row = await LeagueModel.findByPk(id);
  if (!row) return null;
  // Auto-generate joinCode when making public if not already set
  if (values.isPublic && !row.joinCode) {
    values.joinCode = generateJoinCode();
  }
  await row.update(values);
  return toLeague(row);
}

export async function deleteLeague(id: string): Promise<boolean> {
  const deleted = await LeagueModel.destroy({ where: { id } });
  return deleted > 0;
}

/**
 * Clone a league into a brand-new one owned by `creatorId`.
 *
 * The clone starts a fresh season: the new league is always private (no join
 * code), and matches and live-auction state are never carried over. By
 * default every copied player has their auction result cleared — icon
 * players keep their pre-assigned team (remapped to the clone's new team
 * rows), everyone else resets to unsold. If `preserveAuctionResults` is set,
 * every player instead keeps their sold price, sold/unsold status, and team
 * assignment (remapped); this only takes effect when teams are also
 * included, since a sold player needs a team to point to. `overrides` lets
 * the caller edit the league's details at clone time; whatever is omitted
 * falls back to the source league's value.
 *
 * Teams/players/officials are each opt-in. Officials need teams, so they're
 * only copied when teams are too. Player contact numbers are private to the
 * organiser, so they're copied only when `copyContactNumbers` is set (the
 * route allows this solely when the cloner owns the source league).
 *
 * Returns the new league, or null if the source doesn't exist.
 */
export async function cloneLeague(
  sourceId: string,
  creatorId: string,
  creatorEmail: string,
  overrides: Partial<Pick<League, 'name' | 'conductedBy' | 'totalPlayers' | 'templateId' | 'logoUrl' | 'pickPreference'>> = {},
  options: {
    includeTeams?: boolean;
    includePlayers?: boolean;
    includeOfficials?: boolean;
    copyContactNumbers?: boolean;
    preserveAuctionResults?: boolean;
  } = {}
): Promise<League | null> {
  const source = await LeagueModel.findByPk(sourceId);
  if (!source) return null;

  await ensureUser(creatorId, creatorEmail);

  const includeTeams = options.includeTeams ?? true;
  const includePlayers = options.includePlayers ?? true;
  // Officials live on teams, so they can only come along when teams do
  const includeOfficials = (options.includeOfficials ?? true) && includeTeams;
  // A preserved sale needs a team to point to, so this only applies when
  // teams are coming along too
  const preserveAuctionResults = (options.preserveAuctionResults ?? false) && includeTeams;

  const cloneName = overrides.name ?? source.name;
  return withFreshSlug(cloneName, (slug) => sequelize.transaction(async (t) => {
    const newLeague = await LeagueModel.create(
      {
        id:           uuidv4(),
        // A new season gets its own hub address. The hub details (dates,
        // venue, cover, …) are left empty: they describe one season, not two.
        slug,
        name:         cloneName,
        totalPlayers: overrides.totalPlayers ?? source.totalPlayers,
        conductedBy:  overrides.conductedBy ?? source.conductedBy,
        creatorId,
        templateId:   overrides.templateId ?? source.templateId,
        cardStyle:    source.cardStyle,
        logoUrl:      overrides.logoUrl ?? source.logoUrl,
        // A clone always starts as a private league with no auction history
        isPublic:     false,
        joinCode:     null,
        registrationClosed: false,
        // A clone is a fresh season, so its players start with no certificate
        certificatesReleasedAt: null,
        // …but it hands out the same design when it does release
        certificateStyle: source.certificateStyle,
        // Pick preference carries over from the source league by default
        pickPreference: overrides.pickPreference !== undefined ? overrides.pickPreference : (source.pickPreference as League['pickPreference']),
        // A league that vets its players keeps doing so in the next season
        idProofRequired: source.idProofRequired ?? false,
        paymentProofRequired: source.paymentProofRequired ?? false,
        // …and one that runs a closed roster keeps running one
        rosterVisibleToPlayers: source.rosterVisibleToPlayers ?? true,
        playersCanDeleteCards: source.playersCanDeleteCards ?? true,
        // Same teams, same purses, same base price — the new season's auction
        // runs under the rule the last one did
        basePrice: source.basePrice ?? null,
        minSquadSize: source.minSquadSize ?? null,
        maxSquadSize: source.maxSquadSize ?? null,
      },
      { transaction: t }
    );

    // Map each source team id to its freshly-created clone so icon players and
    // officials can be re-pointed at the new rows
    const teamIdMap = new Map<string, string>();
    if (includeTeams) {
      const teams = await TeamModel.findAll({ where: { leagueId: sourceId }, order: [['createdAt', 'ASC']], transaction: t });
      for (const team of teams) {
        const newId = uuidv4();
        teamIdMap.set(team.id, newId);
        await TeamModel.create(
          {
            id:         newId,
            leagueId:   newLeague.id,
            name:       team.name,
            colorHex:   team.colorHex,
            budget:     team.budget,
            maxPlayers: team.maxPlayers,
            logoUrl:    team.logoUrl,
          },
          { transaction: t }
        );
      }
    }

    if (includePlayers) {
      const players = await PlayerModel.findAll({ where: { leagueId: sourceId }, order: [['createdAt', 'ASC']], transaction: t });
      for (const p of players) {
        // Icon players are pinned to a team before the auction, so they keep
        // their team (remapped) even on a fresh season. When preserving
        // auction results, every sold player keeps their team the same way;
        // otherwise everyone but icons resets to unsold.
        const keepTeam = (preserveAuctionResults || p.isIcon) && p.teamId
          ? teamIdMap.get(p.teamId) ?? null
          : null;
        await PlayerModel.create(
          {
            id:             uuidv4(),
            leagueId:       newLeague.id,
            // The clone's players aren't "joined" by the original owners, and
            // a fresh token means only the new organiser controls these cards
            userId:         p.userId,
            creatorToken:   uuidv4(),
            name:           p.name,
            photo:          p.photo,
            battingType:    p.battingType,
            bowlingType:    p.bowlingType,
            role:           p.role,
            isWicketKeeper: p.isWicketKeeper,
            contactNumber:  options.copyContactNumbers ? p.contactNumber : null,
            // A receipt proves a fee was paid for *that* league — the clone is a
            // new season with its own fee, so it always starts unpaid, both the
            // player's receipt and the organizer's confirmation of it
            paymentProofUrl: null,
            paymentReceived: false,
            // Only the source's organizers may clone it, and they already see
            // these players' ID proofs there
            idProofShared:  p.idProofShared,
            isIcon:         p.isIcon,
            preAssignedRole: p.preAssignedRole,
            teamId:         keepTeam,
            soldPrice:      preserveAuctionResults ? p.soldPrice : null,
            isUnsold:       preserveAuctionResults ? p.isUnsold : false,
            statsMatches:   p.statsMatches,
            statsRuns:      p.statsRuns,
            statsWickets:   p.statsWickets,
            statsAverage:   p.statsAverage,
            statsSR:        p.statsSR,
          },
          { transaction: t }
        );
      }
    }

    if (includeOfficials) {
      const officials = await TeamOfficialModel.findAll({ where: { leagueId: sourceId }, order: [['createdAt', 'ASC']], transaction: t });
      for (const o of officials) {
        const newTeamId = teamIdMap.get(o.teamId!);
        // An official whose team didn't come across has nowhere to live
        if (!newTeamId) continue;
        await TeamOfficialModel.create(
          {
            id:            uuidv4(),
            leagueId:      newLeague.id,
            teamId:        newTeamId,
            name:          o.name,
            contactNumber: options.copyContactNumbers ? o.contactNumber : null,
            role:          o.role,
            photo:         o.photo,
          },
          { transaction: t }
        );
      }
    }

    return toLeague(newLeague);
  }));
}

// ── Co-organizers ─────────────────────────────────────────────────────────────

/** Co-organizer rule violation (already added, is the creator, …) — safe to show to the user. */
export class CoOrganizerError extends Error {}

function toCoOrganizer(row: LeagueCoOrganizerModel, user: UserModel | undefined): CoOrganizer {
  return {
    userId:  row.userId!,
    name:    user?.name || '',
    email:   user?.email ?? null,
    photo:   user?.photo ?? '',
    addedAt: row.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

export async function getCoOrganizers(leagueId: string): Promise<CoOrganizer[]> {
  const rows = await LeagueCoOrganizerModel.findAll({ where: { leagueId }, order: [['createdAt', 'ASC']] });
  if (rows.length === 0) return [];
  const users = await UserModel.findAll({ where: { id: { [Op.in]: rows.map((r) => r.userId!) } } });
  const byId = new Map(users.map((u) => [u.id, u]));
  return rows.map((r) => toCoOrganizer(r, byId.get(r.userId!)));
}

export async function isCoOrganizer(leagueId: string, userId: string): Promise<boolean> {
  const row = await LeagueCoOrganizerModel.findOne({ where: { leagueId, userId }, attributes: ['id'] });
  return !!row;
}

/**
 * The shared authorization check for league management: the creator and every
 * co-organizer may manage the league (run the auction, mark players sold,
 * edit teams/settings). Creator-only actions — deleting the league, managing
 * the co-organizer list — must check `league.creatorId` directly instead.
 */
export async function canManageLeague(userId: string | null | undefined, league: League): Promise<boolean> {
  if (!userId) return false;
  if (userId === league.creatorId) return true;
  return isCoOrganizer(league.id, userId);
}

/**
 * Membership — a weaker tier than management, for content that belongs to the
 * league's participants rather than the public: the organizers plus anyone with
 * a player card in this league. Deliberately independent of `league.isPublic`,
 * so a public league's ledger still isn't world-readable.
 */
export async function isLeagueMember(userId: string | null | undefined, league: League): Promise<boolean> {
  if (!userId) return false;
  // The creator is free to check; the other two are one indexed lookup each, so
  // run them together rather than short-circuiting through canManageLeague
  if (userId === league.creatorId) return true;
  const [player, coOrganizer] = await Promise.all([
    PlayerModel.findOne({ where: { leagueId: league.id, userId }, attributes: ['id'] }),
    isCoOrganizer(league.id, userId),
  ]);
  return !!player || coOrganizer;
}

export async function addCoOrganizer(league: League, userId: string, addedBy: string): Promise<CoOrganizer> {
  if (userId === league.creatorId) {
    throw new CoOrganizerError('The creator already manages this league');
  }
  const user = await UserModel.findByPk(userId);
  if (!user) throw new CoOrganizerError('User not found');
  // findOrCreate + the DB unique index on (league_id, user_id) makes a double
  // add safe even when two requests race
  const [row, created] = await LeagueCoOrganizerModel.findOrCreate({
    where:    { leagueId: league.id, userId },
    defaults: { id: uuidv4(), leagueId: league.id, userId, addedBy },
  });
  if (!created) {
    throw new CoOrganizerError(`${user.name || user.email} is already a co-organizer`);
  }
  return toCoOrganizer(row, user);
}

export async function removeCoOrganizer(leagueId: string, userId: string): Promise<boolean> {
  const deleted = await LeagueCoOrganizerModel.destroy({ where: { leagueId, userId } });
  return deleted > 0;
}

export async function getLeaguesCoOrganizedByUser(userId: string): Promise<League[]> {
  const rows = await LeagueCoOrganizerModel.findAll({ where: { userId }, attributes: ['leagueId'] });
  if (rows.length === 0) return [];
  const leagues = await LeagueModel.findAll({
    where: { id: { [Op.in]: rows.map((r) => r.leagueId!) } },
    order: [['createdAt', 'DESC']],
  });
  return leagues.map(toLeague);
}

/**
 * Search existing accounts to add as co-organizers, by name, email or phone
 * (case-insensitive substring). The creator and anyone already co-organizing
 * this league are excluded — results are only ever people who *can* be added.
 */
export async function searchUsersForCoOrganizer(
  league: League,
  query: string,
  limit = 8
): Promise<Array<{ id: string; name: string; email: string; photo: string }>> {
  const existing = await LeagueCoOrganizerModel.findAll({ where: { leagueId: league.id }, attributes: ['userId'] });
  const excluded = [league.creatorId, ...existing.map((r) => r.userId!)];
  const q = `%${query}%`;
  const rows = await UserModel.findAll({
    where: {
      id: { [Op.notIn]: excluded },
      [Op.or]: [
        { name:          { [Op.iLike]: q } },
        { email:         { [Op.iLike]: q } },
        { contactNumber: { [Op.iLike]: q } },
      ],
    },
    order: [['name', 'ASC']],
    limit,
  });
  return rows.map((u) => ({ id: u.id, name: u.name ?? '', email: u.email, photo: u.photo ?? '' }));
}

/**
 * Search PickBid accounts that could be added to `leagueId` as players —
 * powers the organizer's "add from accounts" picker.
 *
 * Unlike `searchPlayersByCreator`, which looks through cards the organizer has
 * typed before, this looks at the `users` table: the account already holds the
 * cricket profile its owner maintains, so picking one copies a card straight
 * out of it and links the card to a real person who can claim it.
 *
 * Two rows are skipped on purpose:
 *  - anyone already holding a card in this league — they're on the roster, so
 *    offering them again only invites a duplicate;
 *  - accounts with no name or no email. Those are the stubs
 *    `findOrCreateUserIdByEmail` mints for on-behalf-of cards; there is no
 *    profile behind one to build a card from, and no address to link it by.
 *
 * And an account whose owner made it private (`profilePublic` off on
 * `/profile`) never appears, whatever the query — not even on an exact email.
 */
export async function searchUserCandidatesForLeague(
  leagueId: string,
  query: string,
  limit = 8
): Promise<LeagueUserCandidate[]> {
  const rostered = await PlayerModel.findAll({ where: { leagueId }, attributes: ['userId'] });
  const rosteredUserIds = rostered.map((r) => r.userId).filter((v): v is string => !!v);

  const q = `%${query}%`;
  const rows = await UserModel.findAll({
    where: {
      profilePublic: true,
      name:  { [Op.ne]: '' },
      email: { [Op.ne]: '' },
      ...(rosteredUserIds.length > 0 ? { id: { [Op.notIn]: rosteredUserIds } } : {}),
      [Op.or]: [
        { name:          { [Op.iLike]: q } },
        { email:         { [Op.iLike]: q } },
        { contactNumber: { [Op.iLike]: q } },
      ],
    },
    order: [['name', 'ASC']],
    limit,
  });

  return rows.map((u) => ({
    userId:         u.id,
    name:           u.name,
    email:          u.email,
    photo:          u.photo ?? '',
    battingType:    (u.battingType ?? 'Right-Hand Bat') as Player['battingType'],
    bowlingType:    (u.bowlingType ?? 'N/A') as Player['bowlingType'],
    role:           (u.role ?? 'Batter') as Player['role'],
    isWicketKeeper: u.isWicketKeeper ?? false,
    contactNumber:  u.contactNumber ?? null,
  }));
}

// ── Teams ─────────────────────────────────────────────────────────────────────

export async function getTeams(
  leagueId: string,
  limits?: Pick<League, 'minSquadSize' | 'maxSquadSize'>
): Promise<Team[]> {
  const [rows, league] = await Promise.all([
    TeamModel.findAll({ where: { leagueId }, order: [['createdAt', 'ASC']] }),
    limits ?? getLeague(leagueId),
  ]);
  if (!league) return [];
  return rows.map((row) => toTeam(row, league));
}

export async function createTeam(data: Omit<Team, 'id' | 'createdAt' | 'minPlayers' | 'logoUrl'> & { logoUrl?: string }): Promise<Team> {
  const row = await TeamModel.create({
    id:         uuidv4(),
    leagueId:   data.leagueId,
    name:       data.name,
    colorHex:   data.colorHex,
    budget:     data.budget,
    maxPlayers: data.maxPlayers,
    logoUrl:    data.logoUrl ?? '',
  });
  const league = await getLeague(data.leagueId);
  if (!league) throw new Error('League not found');
  return toTeam(row, league);
}

export async function updateTeam(id: string, data: Partial<Omit<Team, 'id' | 'leagueId' | 'createdAt' | 'minPlayers'>>): Promise<Team | null> {
  const row = await TeamModel.findByPk(id);
  if (!row) return null;
  await row.update(data);
  const league = await getLeague(row.leagueId!);
  if (!league) throw new Error('League not found');
  return toTeam(row, league);
}

export async function deleteTeam(id: string): Promise<boolean> {
  const deleted = await TeamModel.destroy({ where: { id } });
  return deleted > 0;
}

// ── Team Officials ──────────────────────────────────────────────────────────────

function toOfficial(row: TeamOfficialModel): TeamOfficial {
  return {
    id:            row.id,
    leagueId:      row.leagueId!,
    teamId:        row.teamId!,
    name:          row.name,
    contactNumber: row.contactNumber ?? null,
    role:          row.role ?? 'Official',
    photo:         row.photo ?? '',
    createdAt:     row.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

export async function getOfficials(leagueId: string): Promise<TeamOfficial[]> {
  const rows = await TeamOfficialModel.findAll({ where: { leagueId }, order: [['createdAt', 'ASC']] });
  return rows.map(toOfficial);
}

export async function getOfficial(id: string): Promise<TeamOfficial | null> {
  const row = await TeamOfficialModel.findByPk(id);
  return row ? toOfficial(row) : null;
}

export async function createOfficial(data: Omit<TeamOfficial, 'id' | 'createdAt'>): Promise<TeamOfficial> {
  const row = await TeamOfficialModel.create({
    id:            uuidv4(),
    leagueId:      data.leagueId,
    teamId:        data.teamId,
    name:          data.name,
    contactNumber: data.contactNumber ?? null,
    role:          data.role,
    photo:         data.photo ?? '',
  });
  return toOfficial(row);
}

export async function updateOfficial(
  id: string,
  data: Partial<Omit<TeamOfficial, 'id' | 'leagueId' | 'teamId' | 'createdAt'>>
): Promise<TeamOfficial | null> {
  const row = await TeamOfficialModel.findByPk(id);
  if (!row) return null;
  await row.update(data);
  return toOfficial(row);
}

export async function deleteOfficial(id: string): Promise<boolean> {
  const deleted = await TeamOfficialModel.destroy({ where: { id } });
  return deleted > 0;
}

// ── Sponsors ──────────────────────────────────────────────────────────────────

function toSponsor(row: SponsorModel): Sponsor {
  return {
    id:        row.id,
    leagueId:  row.leagueId!,
    name:      row.name,
    logoUrl:   row.logoUrl ?? '',
    website:   row.website ?? null,
    createdAt: row.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

export async function getSponsors(leagueId: string): Promise<Sponsor[]> {
  const rows = await SponsorModel.findAll({ where: { leagueId }, order: [['createdAt', 'ASC']] });
  return rows.map(toSponsor);
}

export async function getSponsor(id: string): Promise<Sponsor | null> {
  const row = await SponsorModel.findByPk(id);
  return row ? toSponsor(row) : null;
}

export async function createSponsor(data: Omit<Sponsor, 'id' | 'createdAt'>): Promise<Sponsor> {
  const row = await SponsorModel.create({
    id:       uuidv4(),
    leagueId: data.leagueId,
    name:     data.name,
    logoUrl:  data.logoUrl ?? '',
    website:  data.website ?? null,
  });
  return toSponsor(row);
}

export async function updateSponsor(
  id: string,
  data: Partial<Omit<Sponsor, 'id' | 'leagueId' | 'createdAt'>>
): Promise<Sponsor | null> {
  const row = await SponsorModel.findByPk(id);
  if (!row) return null;
  await row.update(data);
  return toSponsor(row);
}

export async function deleteSponsor(id: string): Promise<boolean> {
  const deleted = await SponsorModel.destroy({ where: { id } });
  return deleted > 0;
}

// ── Awards ────────────────────────────────────────────────────────────────────

/** A rejected award write the caller can fix — answered as a 400/409, not a 500. */
export class AwardError extends Error {}

/** Enough for any real prize list, and a ceiling on a runaway client. */
export const MAX_LEAGUE_AWARDS = 50;

/**
 * Maps rows to awards with their linked team and card as they are now. The
 * lookups are scoped to the league as well as the ids, so a stale id can never
 * surface another league's team or card.
 */
async function toAwards(leagueId: string, rows: LeagueAwardModel[]): Promise<LeagueAward[]> {
  if (rows.length === 0) return [];
  const playerIds = [...new Set(rows.map((r) => r.playerId).filter((v): v is string => !!v))];
  // All of the league's teams in one go — a league has a handful, and a player
  // award needs its winner's team as well as the team awards' own — so both
  // lookups run in parallel rather than players-then-teams.
  const [teams, players] = await Promise.all([
    TeamModel.findAll({ where: { leagueId }, attributes: ['id', 'name', 'colorHex', 'logoUrl'] }),
    playerIds.length
      ? PlayerModel.findAll({ where: { id: playerIds, leagueId }, attributes: ['id', 'name', 'photo', 'teamId'] })
      : [],
  ]);
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(players.map((p) => [p.id, p]));
  return rows.map((row) => {
    const team = row.teamId ? teamById.get(row.teamId) : undefined;
    const player = row.playerId ? playerById.get(row.playerId) : undefined;
    const playerTeam = player?.teamId ? teamById.get(player.teamId) : undefined;
    return {
      id:            row.id,
      leagueId:      row.leagueId!,
      title:         row.title,
      recipientName: row.recipientName ?? '',
      teamId:        row.teamId ?? null,
      playerId:      row.playerId ?? null,
      team:          team ? { name: team.name, colorHex: team.colorHex, logoUrl: team.logoUrl ?? '' } : null,
      player:        player
        ? {
          name: player.name, photo: player.photo ?? '',
          teamName: playerTeam?.name ?? null, teamColor: playerTeam?.colorHex ?? null,
        }
        : null,
      details:       row.details ?? null,
      position:      row.position,
      createdAt:     row.createdAt?.toISOString() ?? new Date().toISOString(),
      updatedAt:     row.updatedAt?.toISOString() ?? new Date().toISOString(),
    };
  });
}

/**
 * Checks a linked team or card belongs to this league and snapshots its name
 * into `recipientName`, so the award still names them if the link is later
 * nulled by a delete.
 */
async function resolveAwardRecipient(
  leagueId: string,
  input: AwardInput,
): Promise<Pick<LeagueAwardModel, 'recipientName' | 'teamId' | 'playerId'>> {
  if (input.teamId) {
    const team = await TeamModel.findOne({ where: { id: input.teamId, leagueId }, attributes: ['name'] });
    if (!team) throw new AwardError('That team is not in this league');
    return { recipientName: team.name, teamId: input.teamId, playerId: null };
  }
  if (input.playerId) {
    const player = await PlayerModel.findOne({ where: { id: input.playerId, leagueId }, attributes: ['name'] });
    if (!player) throw new AwardError('That player is not in this league');
    return { recipientName: player.name, teamId: null, playerId: input.playerId };
  }
  return { recipientName: input.recipientName, teamId: null, playerId: null };
}

export async function getAwards(leagueId: string): Promise<LeagueAward[]> {
  const rows = await LeagueAwardModel.findAll({
    where: { leagueId },
    order: [['position', 'ASC'], ['createdAt', 'ASC']],
  });
  return toAwards(leagueId, rows);
}

/** The most recently added awards, newest first, and how many there are in all. */
export async function getRecentAwards(leagueId: string, limit: number): Promise<{ awards: LeagueAward[]; total: number }> {
  const [rows, total] = await Promise.all([
    LeagueAwardModel.findAll({ where: { leagueId }, order: [['createdAt', 'DESC']], limit }),
    LeagueAwardModel.count({ where: { leagueId } }),
  ]);
  return { awards: await toAwards(leagueId, rows), total };
}

/** Adds an award at the end of the list. */
export async function createAward(leagueId: string, input: AwardInput): Promise<LeagueAward> {
  const recipient = await resolveAwardRecipient(leagueId, input);
  const [count, last] = await Promise.all([
    LeagueAwardModel.count({ where: { leagueId } }),
    LeagueAwardModel.max<number, LeagueAwardModel>('position', { where: { leagueId } }),
  ]);
  if (count >= MAX_LEAGUE_AWARDS) throw new AwardError(`A league can have at most ${MAX_LEAGUE_AWARDS} awards`);
  const row = await LeagueAwardModel.create({
    id:       uuidv4(),
    leagueId,
    title:    input.title,
    details:  input.details,
    // Two simultaneous adds can share a position; `getAwards` breaks the tie
    // by creation time, so the order is still stable.
    position: (last ?? -1) + 1,
    ...recipient,
  });
  const [award] = await toAwards(leagueId, [row]);
  return award;
}

/** Replaces an award's content, keeping its place. Null when it isn't in this league. */
export async function updateAward(leagueId: string, awardId: string, input: AwardInput): Promise<LeagueAward | null> {
  const row = await LeagueAwardModel.findOne({ where: { id: awardId, leagueId } });
  if (!row) return null;
  const recipient = await resolveAwardRecipient(leagueId, input);
  await row.update({ title: input.title, details: input.details, ...recipient, updatedAt: new Date() });
  const [award] = await toAwards(leagueId, [row]);
  return award;
}

export async function deleteAward(leagueId: string, awardId: string): Promise<boolean> {
  const deleted = await LeagueAwardModel.destroy({ where: { id: awardId, leagueId } });
  return deleted > 0;
}

/**
 * Sets the display order. `ids` must be exactly this league's awards — a list
 * built before another organizer added or removed one is refused, rather than
 * leaving that award with a stale position.
 */
export async function reorderAwards(leagueId: string, ids: string[]): Promise<LeagueAward[]> {
  await sequelize.transaction(async (transaction) => {
    const rows = await LeagueAwardModel.findAll({
      where: { leagueId }, attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE,
    });
    const current = new Set(rows.map((r) => r.id));
    if (ids.length !== current.size || new Set(ids).size !== ids.length || !ids.every((id) => current.has(id))) {
      throw new AwardError('The award list changed — reload and try again');
    }
    await Promise.all(ids.map((id, position) =>
      LeagueAwardModel.update({ position }, { where: { id, leagueId }, transaction })));
  });
  return getAwards(leagueId);
}

// ── Ledger (income & expense) ─────────────────────────────────────────────────

function toLedger(row: LeagueLedgerModel, updatedByName: string | null): LeagueLedger {
  return {
    leagueId:      row.leagueId!,
    content:       row.content ?? '',
    published:     row.published ?? false,
    updatedByName,
    createdAt:     row.createdAt?.toISOString() ?? new Date().toISOString(),
    updatedAt:     row.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
}

export async function getLedger(leagueId: string): Promise<LeagueLedger | null> {
  const row = await LeagueLedgerModel.findByPk(leagueId);
  if (!row) return null;
  const author = row.updatedBy ? await UserModel.findByPk(row.updatedBy, { attributes: ['name', 'email'] }) : null;
  return toLedger(row, author ? author.name || author.email || null : null);
}

/**
 * Cheap "is there something for members to read?" check, used by the league
 * payload to decide whether to surface the Ledger link. Selects no content.
 */
export async function hasPublishedLedger(leagueId: string): Promise<boolean> {
  const row = await LeagueLedgerModel.findOne({
    where: { leagueId, published: true },
    attributes: ['leagueId'],
  });
  return !!row;
}

/**
 * Create-or-update the league's ledger. `content` and `published` are both
 * optional so the editor can save a draft, publish an unchanged draft, or
 * unpublish, all through one call. `updatedAt` is stamped here rather than by
 * Sequelize because these models run with `timestamps: false`.
 */
export async function saveLedger(
  leagueId: string,
  data: { content?: string; published?: boolean; updatedBy: string }
): Promise<LeagueLedger> {
  const [row] = await LeagueLedgerModel.findOrCreate({
    where:    { leagueId },
    defaults: {
      leagueId,
      content:   data.content ?? '',
      published: data.published ?? false,
      updatedBy: data.updatedBy,
    },
  });
  await row.update({
    ...(data.content   !== undefined ? { content: data.content }     : {}),
    ...(data.published !== undefined ? { published: data.published } : {}),
    updatedBy: data.updatedBy,
    updatedAt: new Date(),
  });
  const author = await UserModel.findByPk(data.updatedBy, { attributes: ['name', 'email'] });
  return toLedger(row, author ? author.name || author.email || null : null);
}

export async function deleteLedger(leagueId: string): Promise<boolean> {
  const deleted = await LeagueLedgerModel.destroy({ where: { leagueId } });
  return deleted > 0;
}

// ── Participation certificates ────────────────────────────────────────────────
//
// Certificates are gated on one league-level timestamp rather than a per-player
// row: an organizer "releases" the whole league at once, and every player who
// holds a card in it can then download theirs. Nothing is generated or stored
// up front — the certificate is rendered on demand from the card and the league.

function toCertificate(
  league: LeagueModel,
  player: PlayerModel,
  team: TeamModel | null
): LeagueCertificate {
  return {
    leagueId:     league.id,
    leagueName:   league.name,
    conductedBy:  league.conductedBy,
    logoUrl:      league.logoUrl ?? '',
    templateId:   league.templateId ?? 'classic-green',
    style:        toCertificateStyleId(league.certificateStyle),
    playerId:     player.id,
    playerName:   player.name,
    role:         player.role as LeagueCertificate['role'],
    teamName:     team?.name ?? null,
    teamColorHex: team?.colorHex ?? null,
    // Callers only reach this mapper for a released league, so the timestamp is set
    releasedAt:   league.certificatesReleasedAt?.toISOString() ?? new Date().toISOString(),
  };
}

/**
 * Release certificates for a league, or withdraw them again. Releasing stamps
 * the current time — that stamp is the issue date printed on every certificate,
 * so re-releasing after a withdrawal deliberately re-dates them.
 */
export async function setCertificatesReleased(
  leagueId: string,
  released: boolean
): Promise<League | null> {
  const row = await LeagueModel.findByPk(leagueId);
  if (!row) return null;
  await row.update({ certificatesReleasedAt: released ? new Date() : null });
  return toLeague(row);
}

/**
 * Every certificate this user can download, newest league first. Matches on the
 * `userId` stamped on a player card at join time, so it follows the account
 * rather than the device, and skips leagues whose organizers haven't released.
 */
export async function getCertificatesForUser(userId: string): Promise<LeagueCertificate[]> {
  const user = await UserModel.findByPk(userId);
  if (!user) return [];
  const players = await PlayerModel.findAll({ where: { userId } });
 if (players.length === 0) return [];

  const leagues = await LeagueModel.findAll({
    where: {
      id: { [Op.in]: players.map((p) => p.leagueId!) },
      certificatesReleasedAt: { [Op.ne]: null },
    },
    order: [['certificatesReleasedAt', 'DESC']],
  });
  if (leagues.length === 0) return [];

  const teamIds = players.map((p) => p.teamId).filter((t): t is string => !!t);
  const teams = teamIds.length
    ? await TeamModel.findAll({ where: { id: { [Op.in]: teamIds } } })
    : [];
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playersByLeague = new Map<string, PlayerModel>();
  for (const p of players) {
    // One card per league per user in practice; keep the first if that ever breaks
    if (!playersByLeague.has(p.leagueId!)) playersByLeague.set(p.leagueId!, p);
  }

  return leagues.flatMap((league) => {
    const player = playersByLeague.get(league.id);
    if (!player) return [];
    return [toCertificate(league, player, player.teamId ? teamById.get(player.teamId) ?? null : null)];
  });
}

/**
 * Every league this user has a card in, newest card first, with the team the
 * auction put them in. Matches on the card's `userId`, like certificates, so
 * it follows the account across devices; reads only the columns it maps, so
 * nothing organizer-only (contact, receipts, the card token) is loaded.
 */
export async function getSeasonsForUser(userId: string): Promise<ProfileSeason[]> {
  const players = await PlayerModel.findAll({
    where: { userId },
    attributes: ['id', 'leagueId', 'teamId', 'soldPrice', 'isIcon', 'preAssignedRole', 'isUnsold', 'createdAt'],
    order: [['createdAt', 'DESC']],
  });
  if (players.length === 0) return [];

  const leagueIds = [...new Set(players.map((p) => p.leagueId!))];
  const teamIds = [...new Set(players.map((p) => p.teamId).filter((t): t is string => !!t))];
  const [leagues, teams] = await Promise.all([
    LeagueModel.findAll({ where: { id: { [Op.in]: leagueIds } }, attributes: ['id', 'name'] }),
    teamIds.length
      ? TeamModel.findAll({ where: { id: { [Op.in]: teamIds } }, attributes: ['id', 'name', 'colorHex'] })
      : Promise.resolve([]),
  ]);
  const leagueById = new Map(leagues.map((l) => [l.id, l]));
  const teamById = new Map(teams.map((t) => [t.id, t]));

  return players.flatMap((p) => {
    const league = leagueById.get(p.leagueId!);
    if (!league) return [];
    const team = p.teamId ? teamById.get(p.teamId) ?? null : null;
    return [{
      playerId: p.id,
      leagueId: league.id,
      leagueName: league.name,
      joinedAt: (p.createdAt ?? new Date()).toISOString(),
      teamId: team?.id ?? null,
      teamName: team?.name ?? null,
      teamColorHex: team?.colorHex ?? null,
      soldPrice: p.soldPrice ?? null,
      isIcon: p.isIcon ?? false,
      preAssignedRole: p.preAssignedRole ?? null,
      isUnsold: p.isUnsold ?? false,
    }];
  });
}

/**
 * One certificate, for the route that renders the PNG. Returns null when the
 * league hasn't released certificates or the player isn't in it, so an
 * unreleased certificate is a 404 rather than a rendered image.
 *
 * `playerUserId` comes back alongside so the caller can check ownership without
 * a second query — the route only serves the player themselves or an organizer.
 */
export async function getCertificateForPlayer(
  leagueId: string,
  playerId: string
): Promise<{ certificate: LeagueCertificate; playerUserId: string | null } | null> {
  const [league, player] = await Promise.all([
    LeagueModel.findByPk(leagueId),
    PlayerModel.findByPk(playerId),
  ]);
  if (!league || !league.certificatesReleasedAt) return null;
  if (!player || player.leagueId !== leagueId) return null;
  const team = player.teamId ? await TeamModel.findByPk(player.teamId) : null;
  return {
    certificate: toCertificate(league, player, team),
    playerUserId: player.userId ?? null,
  };
}

// ── Players ───────────────────────────────────────────────────────────────────

export async function getPlayers(leagueId: string): Promise<Player[]> {
  const rows = await PlayerModel.findAll({ where: { leagueId }, order: [['createdAt', 'ASC']] });
  return rows.map(toPlayer);
}

/**
 * Counts the league sidebar needs, and nothing else — it decides whether to
 * offer *Release Certificates* (needs at least one card) and *Reset Auction*
 * (needs results to clear). Two `COUNT(*)`s rather than the full roster read
 * the league GET does: the sidebar renders on every league screen, so paying
 * ~100 KB of player cards for two booleans would undo the point of it.
 */
export async function getLeagueNavCounts(
  leagueId: string
): Promise<{ players: number; hasAuctionData: boolean }> {
  const [players, auctionResults] = await Promise.all([
    PlayerModel.count({ where: { leagueId } }),
    // Mirrors `hasAuctionData` on the league page: a non-icon player sitting on
    // a team, or anyone flagged unsold. Icon players are pre-assigned, so they
    // survive a reset and don't count as something to clear.
    PlayerModel.count({
      where: {
        leagueId,
        [Op.or]: [
          { teamId: { [Op.ne]: null }, isIcon: false },
          { isUnsold: true },
        ],
      },
    }),
  ]);
  return { players, hasAuctionData: auctionResults > 0 };
}

export async function getPlayer(id: string): Promise<Player | null> {
  const row = await PlayerModel.findByPk(id);
  return row ? toPlayer(row) : null;
}

/**
 * Search players this creator has previously added, across every league they
 * run — powers the "search & select" picker on the Add Player page so a
 * recurring player (same person, new season) doesn't need re-typing.
 * Matches by name (case-insensitive substring), skips the league being added
 * to, and collapses the same person's repeat cards (matched by name + phone)
 * down to their most recent one.
 */
export async function searchPlayersByCreator(
  creatorId: string,
  query: string,
  excludeLeagueId: string,
  limit = 8
): Promise<Player[]> {
  const leagues = await LeagueModel.findAll({ where: { creatorId }, attributes: ['id'] });
  const leagueIds = leagues.map((l) => l.id).filter((leagueId) => leagueId !== excludeLeagueId);
  if (leagueIds.length === 0) return [];

  const rows = await PlayerModel.findAll({
    where: {
      leagueId: { [Op.in]: leagueIds },
      name: { [Op.iLike]: `%${query}%` },
    },
    order: [['createdAt', 'DESC']],
    limit: limit * 4,
  });

  const seen = new Set<string>();
  const deduped: PlayerModel[] = [];
  for (const row of rows) {
    const key = `${row.name.trim().toLowerCase()}|${row.contactNumber ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(row);
    if (deduped.length >= limit) break;
  }

  return deduped.map(toPlayer);
}

/**
 * Find-or-create a user account for a player being added by their league
 * creator, so the player row links to its own account instead of the
 * creator's. Never returns the creator's own id.
 */
export async function findOrCreateUserIdByEmail(email: string): Promise<string> {
  // Lowercased like Google's sign-in emails and the sheet import's, so typing
  // `Name@Gmail.com` finds the real account instead of minting a second one
  const trimmed = email.trim().toLowerCase();
  const [user] = await UserModel.findOrCreate({ where: { email: trimmed }, defaults: { id: uuidv4(), email: trimmed } });
  return user.id;
}

/**
 * Resolves the userId to reuse when a creator picks an existing player from
 * `searchPlayersByCreator` instead of typing a new one in — avoids creating a
 * duplicate user for someone already in the system. Re-checks league
 * ownership server-side (rather than trusting a client-supplied userId) so a
 * creator can only reuse identities from their own players.
 * Returns undefined if playerId doesn't resolve to one of this creator's own players.
 */
export async function getCreatorOwnedPlayerUserId(
  creatorId: string,
  playerId: string
): Promise<string | null | undefined> {
  const player = await PlayerModel.findByPk(playerId);
  if (!player) return undefined;
  const league = await LeagueModel.findByPk(player.leagueId);
  if (!league || league.creatorId !== creatorId) return undefined;
  return player.userId ?? null;
}

/**
 * Whether a card about to be added looks like someone already in the league:
 * the same phone number (compared on its last ten digits, so "+91 98…" and
 * "98…" agree), or failing that the same name once case and punctuation are
 * set aside. A phone match is reported first — it is the stronger signal; two
 * different people do share a name. Returns the existing card's name so an
 * organizer can see who it clashed with.
 */
export async function findDuplicatePlayer(
  leagueId: string,
  name: string,
  contactNumber: string | null | undefined
): Promise<{ reason: 'phone' | 'name'; name: string } | null> {
  const rows = await PlayerModel.findAll({ where: { leagueId }, attributes: ['name', 'contactNumber'] });
  const phone = localPhoneDigits(contactNumber);
  if (phone.length >= 7) {
    const samePhone = rows.find((r) => localPhoneDigits(r.contactNumber) === phone);
    if (samePhone) return { reason: 'phone', name: samePhone.name };
  }
  const key = playerNameKey(name);
  const sameName = key ? rows.find((r) => playerNameKey(r.name) === key) : undefined;
  return sameName ? { reason: 'name', name: sameName.name } : null;
}

export async function createPlayer(
  data: Omit<Player, 'id' | 'createdAt' | 'creatorTokenHash'> & {
    creatorToken: string;
    /** True only when the player registered this card themselves; see `getLeagueDocuments`. */
    idProofShared: boolean;
  }
): Promise<Player> {
  const row = await PlayerModel.create({
    id:             uuidv4(),
    idProofShared:  data.idProofShared,
    leagueId:       data.leagueId,
    userId:         data.userId ?? null,
    name:           data.name,
    photo:          data.photo,
    battingType:    data.battingType,
    bowlingType:    data.bowlingType,
    role:           data.role,
    isWicketKeeper: data.isWicketKeeper,
    creatorToken:   data.creatorToken,
    contactNumber:  data.contactNumber ?? null,
    paymentProofUrl: data.paymentProofUrl ?? null,
    teamId:         data.teamId ?? null,
    soldPrice:      data.soldPrice ?? null,
    isUnsold:       data.isUnsold ?? false,
    isIcon:         data.isIcon ?? false,
    preAssignedRole: data.preAssignedRole ?? null,
    statsMatches:   data.statsMatches ?? null,
    statsRuns:      data.statsRuns ?? null,
    statsWickets:   data.statsWickets ?? null,
    statsAverage:   data.statsAverage ?? null,
    statsSR:        data.statsSR ?? null,
  });
  return toPlayer(row);
}

/**
 * Adds a whole registration sheet's worth of cards in one transaction — all of
 * them or none, so a failure halfway never leaves an organizer guessing which
 * rows made it.
 *
 * A row with an email is linked to that person's account (minted if they have
 * never signed in), exactly as the Add Player form does, so the card turns up
 * on their profile. A row without one stays unlinked rather than being pinned
 * on the organizer: `userId` means "whose card this is".
 */
export async function importPlayers(
  leagueId: string,
  rows: Array<Pick<Player, 'name' | 'battingType' | 'bowlingType' | 'role' | 'isWicketKeeper'> & {
    contactNumber: string | null;
    email: string | null;
  }>
): Promise<number> {
  if (rows.length === 0) return 0;
  return sequelize.transaction(async (t) => {
    const emails = [...new Set(rows.map((r) => r.email).filter((e): e is string => !!e))];
    const userIdByEmail = new Map<string, string>();
    if (emails.length > 0) {
      const known = await UserModel.findAll({ where: { email: { [Op.in]: emails } }, attributes: ['id', 'email'], transaction: t });
      for (const u of known) userIdByEmail.set(u.email, u.id);
      const fresh = emails.filter((e) => !userIdByEmail.has(e)).map((email) => ({ id: uuidv4(), email }));
      if (fresh.length > 0) {
        await UserModel.bulkCreate(fresh, { transaction: t });
        for (const u of fresh) userIdByEmail.set(u.email, u.id);
      }
    }
    // Spread the timestamps a millisecond apart so the roster — ordered by
    // `createdAt` — keeps the sheet's order instead of an arbitrary one.
    const now = Date.now();
    const created = await PlayerModel.bulkCreate(
      rows.map((r, i) => ({
        id:             uuidv4(),
        leagueId,
        userId:         r.email ? userIdByEmail.get(r.email) ?? null : null,
        name:           r.name,
        photo:          '',
        battingType:    r.battingType,
        bowlingType:    r.bowlingType,
        role:           r.role,
        isWicketKeeper: r.isWicketKeeper,
        creatorToken:   uuidv4(),
        contactNumber:  r.contactNumber,
        createdAt:      new Date(now + i),
      })),
      { transaction: t }
    );
    return created.length;
  });
}

export async function updatePlayer(
  id: string,
  data: Partial<Omit<Player, 'id' | 'leagueId' | 'creatorTokenHash' | 'createdAt'>>
): Promise<Player | null> {
  const row = await PlayerModel.findByPk(id);
  if (!row) return null;
  await row.update(data);
  return toPlayer(row);
}

export async function deletePlayer(id: string): Promise<boolean> {
  const deleted = await PlayerModel.destroy({ where: { id } });
  return deleted > 0;
}

/** Auction rule violation (squad full, over budget, unknown team) — safe to show to the user. */
export class AuctionRuleError extends Error {}

/**
 * Assign a player to a team, enforcing squad-size and budget rules atomically.
 *
 * The team row is locked for the duration of the transaction so two
 * simultaneous sales to the same team can't both pass validation and
 * oversell the squad or overspend the purse.
 *
 * When the league has a base price, the purse check is the reserve rule from
 * `auctionLimits`: the team must keep the base price back for every *other*
 * slot it still has to fill. This is the authoritative copy of that rule —
 * the screens show the same limit, but a sale from a stale or second device
 * is refused here. Two deliberate allowances:
 *  - a player with no price (a pre-assigned icon) is never held to it;
 *  - lowering the price of a player already in the squad always passes it, so
 *    a team that is already short can be corrected back into line.
 *
 * `enforceBasePrice` additionally refuses a price under the base price. Only
 * the live auction asks for it — the team page's free signings and
 * corrections are the organizer's call.
 */
export async function assignPlayerToTeam(
  playerId: string,
  teamId: string,
  soldPrice: number | null,
  extra: Partial<Omit<Player, 'id' | 'leagueId' | 'creatorTokenHash' | 'createdAt' | 'teamId' | 'soldPrice'>> = {},
  options: { enforceBasePrice?: boolean } = {}
): Promise<Player | null> {
  return sequelize.transaction(async (t) => {
    const row = await PlayerModel.findByPk(playerId, { transaction: t });
    if (!row) return null;
    // Settings and signings take this lock in the same order, so a concurrent
    // sale cannot exceed a freshly lowered league maximum.
    const league = await LeagueModel.findByPk(row.leagueId!, { transaction: t, lock: t.LOCK.SHARE });
    if (!league) throw new AuctionRuleError('League not found');
    const team = await TeamModel.findOne({
      where: { id: teamId, leagueId: row.leagueId! },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!team) throw new AuctionRuleError('Team not found in this league');

    const squad = await PlayerModel.findAll({
      where: { teamId, id: { [Op.ne]: playerId } },
      attributes: ['soldPrice'],
      transaction: t,
    });
    const bounds = squadLimits(team.maxPlayers ?? 11, league);
    if (squad.length >= bounds.maxPlayers) {
      throw new AuctionRuleError(`${team.name} squad is already full`);
    }
    if (soldPrice != null) {
      const basePrice = Math.max(0, league.basePrice ?? 0);
      if (options.enforceBasePrice && soldPrice < basePrice) {
        throw new AuctionRuleError(`Below the base price of ${formatINR(basePrice)}`);
      }
      const spent = squad.reduce((s, p) => s + (p.soldPrice ?? 0), 0);
      if (spent + soldPrice > team.budget) {
        throw new AuctionRuleError(`Exceeds ${team.name}'s remaining budget`);
      }
      const limits = auctionLimits({
        budget: team.budget, spent, squadSize: squad.length,
        ...bounds, basePrice,
      });
      const isReduction = row.teamId === teamId && soldPrice <= (row.soldPrice ?? 0);
      if (soldPrice > limits.maxBid && !isReduction) {
        throw new AuctionRuleError(reserveRuleMessage(team.name, limits, formatINR));
      }
    }

    await row.update({ ...extra, teamId, soldPrice }, { transaction: t });
    return toPlayer(row);
  });
}

/**
 * Clear auction results for a league so it can be re-run from scratch.
 *
 * Un-assigns every sold player and clears unsold flags. Pre-assigned icon
 * players keep their team — they were pinned before the auction, not won in
 * it. Returns how many players were reset.
 */
export async function resetAuction(leagueId: string): Promise<number> {
  const [count] = await PlayerModel.update(
    { teamId: null, soldPrice: null, isUnsold: false },
    { where: { leagueId, isIcon: false } }
  );
  return count;
}

// ── Auction change log ────────────────────────────────────────────────────────

/**
 * Appends one entry to a league's auction change log. Callers treat this as
 * best-effort — a sale must never fail because its log line did — so it is
 * awaited inside their own try/catch, after the response where they can.
 */
export async function recordAuctionChange(entry: Omit<AuctionChange, 'id' | 'createdAt'>): Promise<void> {
  await AuctionChangeModel.create({ id: uuidv4(), ...entry });
}

/** A league's change log, newest first. */
export async function getAuctionChanges(leagueId: string, limit = 300): Promise<AuctionChange[]> {
  const rows = await AuctionChangeModel.findAll({ where: { leagueId }, order: [['createdAt', 'DESC']], limit });
  return rows.map((r) => ({
    id:           r.id,
    leagueId:     r.leagueId!,
    action:       r.action as AuctionChange['action'],
    source:       r.source as AuctionChange['source'],
    playerId:     r.playerId ?? null,
    playerName:   r.playerName,
    fromTeamName: r.fromTeamName ?? null,
    toTeamName:   r.toTeamName ?? null,
    fromPrice:    r.fromPrice ?? null,
    toPrice:      r.toPrice ?? null,
    actorId:      r.actorId ?? null,
    actorName:    r.actorName,
    createdAt:    r.createdAt?.toISOString() ?? new Date().toISOString(),
  }));
}

/** The name to put beside an action in a log; falls back to the email's local part. */
export async function getUserDisplayName(userId: string): Promise<string> {
  const user = await UserModel.findByPk(userId, { attributes: ['name', 'email'] });
  return user?.name?.trim() || user?.email?.split('@')[0] || 'An organizer';
}

// ── Global leaderboard ──────────────────────────────────────────────────────────

/** One row of the raw candidate pool behind the global leaderboard. */
interface TopBidRow {
  id: string;
  name: string;
  photo: string | null;
  sold_price: number | string;
  budget: number | string;
  purse_share: number | string;
  is_icon: boolean;
  league_id: string;
  league_name: string;
  team_name: string;
  team_color: string | null;
}

/**
 * How many candidate buys to pull per board slot. The board shows one row per
 * *person*, and the regulars who dominate it turn up in three or four leagues
 * each, so the pool has to be several times the slot count for twenty distinct
 * players to survive the grouping — and wide enough that a player's other big
 * buys are in it to be counted.
 */
const TOP_BID_POOL_FACTOR = 10;

/**
 * Bucket the candidate pool into one list per person, best buy first.
 *
 * **The name is the only identity available.** `players.user_id` is whoever
 * *created* the card, not who the player is — an organizer who bulk-adds their
 * whole league while signed in stamps their own id on every card (one account
 * here owns 144 cards under 144 different names), and `contact_number` gets
 * reused as a placeholder across players. Matching on either merged whole
 * leagues into a single "player". So two buys are the same person when their
 * names match once punctuation, digits and case are stripped, and the cost of
 * that is namesakes: two different Rahuls in different leagues share a row.
 *
 * Only the best buy per league survives in a bucket, so a namesake inside one
 * league can't inflate the badge — the count is leagues, not sales.
 */
function groupBuysByPerson(rows: TopBidRow[]): TopBidRow[][] {
  const byPerson = new Map<string, TopBidRow[]>();
  for (const row of rows) {
    const key = playerNameKey(row.name) || `id:${row.id}`; // a nameless card merges with nothing
    const bucket = byPerson.get(key);
    if (!bucket) { byPerson.set(key, [row]); continue; }
    if (bucket.some((b) => b.league_id === row.league_id)) continue;
    bucket.push(row);
  }
  // Rows arrive best-first, so each bucket leads with the person's best buy and
  // the map's insertion order is already the board's order.
  return [...byPerson.values()];
}

/**
 * The biggest buys across the entire system, ranked by **share of the buying
 * team's purse** rather than raw rupees, one row per player.
 *
 * Every league sets its own budgets — a ₹1 lakh street tournament and a ₹10
 * crore corporate league both live here — so ordering on `sold_price` only ever
 * surfaced whoever picked the biggest numbers. `sold_price / budget` puts every
 * auction on the same 0–1 scale, and price breaks ties inside it.
 *
 * The same regulars then went big in several leagues each and took three slots
 * apiece, so buys are grouped by person and only the best one is ranked; the
 * rest ride along in `otherBuys` for the badge and its tooltip. Counts are
 * therefore over the candidate pool, not a player's whole career — a small buy
 * that never came near the board isn't in it.
 *
 * Cards without a photo are left out: the board is a showcase, and a strip of
 * faceless jerseys reads as empty. Filtering before the pool `LIMIT` keeps the
 * board full instead of shrinking it after the fact.
 *
 * Raw SQL because the ordering key spans two tables and there is no
 * Player↔Team association to lean on; the alternative is pulling every sold
 * player into JS to rank them. Both divisor and dividend are INTEGER columns,
 * hence the float cast — Postgres would otherwise floor the ratio to 0.
 */
export async function getTopBids(limit = 20): Promise<TopBid[]> {
  const rows = await sequelize.query<TopBidRow>(
    `SELECT p.id,
            p.name,
            p.photo,
            p.sold_price,
            p.is_icon,
            p.league_id,
            t.budget,
            t.name       AS team_name,
            t.color_hex  AS team_color,
            l.name       AS league_name,
            p.sold_price::float8 / t.budget AS purse_share
       FROM players p
       JOIN teams   t ON t.id = p.team_id
       JOIN leagues l ON l.id = p.league_id
      WHERE p.sold_price > 0 AND t.budget > 0
        AND NULLIF(btrim(p.photo), '') IS NOT NULL
      ORDER BY purse_share DESC, p.sold_price DESC
      LIMIT :pool`,
    { replacements: { pool: limit * TOP_BID_POOL_FACTOR }, type: QueryTypes.SELECT }
  );

  return groupBuysByPerson(rows).slice(0, limit).map(([best, ...others]) => ({
    playerId:   best.id,
    playerName: best.name,
    photo:      best.photo ?? '',
    soldPrice:  Number(best.sold_price),
    teamBudget: Number(best.budget),
    purseShare: Number(best.purse_share),
    isIcon:     best.is_icon ?? false,
    leagueId:   best.league_id,
    leagueName: best.league_name ?? '—',
    teamName:   best.team_name ?? '—',
    teamColor:  best.team_color ?? '#64748b',
    otherBuys:  others.map((o) => ({
      leagueId:   o.league_id,
      leagueName: o.league_name ?? '—',
      teamName:   o.team_name ?? '—',
      soldPrice:  Number(o.sold_price),
      purseShare: Number(o.purse_share),
    })),
  }));
}

/**
 * Whole-platform totals for the landing page's stats strip. "Sold" uses the
 * same definition as the bid leaderboard: assigned to a team at a price > 0.
 */
export async function getPlatformStats(): Promise<PlatformStats> {
  const [leagues, players, teams, playersSold] = await Promise.all([
    LeagueModel.count(),
    PlayerModel.count(),
    TeamModel.count(),
    PlayerModel.count({ where: { teamId: { [Op.ne]: null }, soldPrice: { [Op.gt]: 0 } } }),
  ]);
  return { leagues, players, teams, playersSold };
}

// ── Live auction state ──────────────────────────────────────────────────────────
// One ephemeral JSON blob per league, written by the creator's auction page on
// each transition and polled by spectators to mirror the auction in real time.

export async function getAuctionLive(leagueId: string): Promise<LiveAuctionState | null> {
  const row = await AuctionLiveModel.findByPk(leagueId);
  return (row?.state as LiveAuctionState | undefined) ?? null;
}

export async function setAuctionLive(leagueId: string, state: LiveAuctionState): Promise<void> {
  await AuctionLiveModel.upsert({ leagueId, state, updatedAt: new Date() });
}

export async function clearAuctionLive(leagueId: string): Promise<void> {
  await AuctionLiveModel.destroy({ where: { leagueId } });
}

/**
 * Row → "is an auction being run right now" summary, or null.
 *
 * The row's own `updatedAt` is stamped server-side on every broadcast, so it —
 * not the auctioneer's clock inside the blob — decides staleness. A finished
 * auction doesn't count as live either: `done` sits on the board until someone
 * resets the auction or clears the broadcast.
 */
function toLiveSummary(
  state: unknown,
  updatedAt: Date | string | null | undefined
): LiveAuctionSummary | null {
  const live = (state ?? null) as LiveAuctionState | null;
  if (!live || live.phase === 'done' || live.phase === 'lobby') return null;
  const stamp = updatedAt ? new Date(updatedAt) : null;
  if (!stamp || Number.isNaN(stamp.getTime())) return null;
  if (Date.now() - stamp.getTime() > LIVE_AUCTION_TTL_MS) return null;
  return {
    phase:     live.phase,
    round:     live.progress?.round ?? 1,
    sold:      live.progress?.sold ?? 0,
    total:     live.progress?.total ?? 0,
    updatedAt: stamp.toISOString(),
  };
}

/** Whether an auction is being run right now in one league. */
export async function getAuctionLiveSummary(leagueId: string): Promise<LiveAuctionSummary | null> {
  const row = await AuctionLiveModel.findByPk(leagueId);
  return row ? toLiveSummary(row.state, row.updatedAt) : null;
}

/**
 * Where each of these leagues stands, keyed by league id. One grouped query plus
 * the live boards, however many leagues a dashboard lists.
 *
 * The rules are the Tournament Hub's, in SQL: "played" and "live" follow
 * `matchState`, and the champion is the winner of the last decided final in
 * `fixtureOrder` (undated matches sort last).
 */
export async function getLeagueOverviews(leagueIds: string[]): Promise<Record<string, LeagueOverview>> {
  if (leagueIds.length === 0) return {};
  const [rows, liveRows] = await Promise.all([
    sequelize.query<Omit<LeagueOverview, 'status' | 'champion' | 'liveAuction'> & {
      leagueId: string;
      started: number;
      finalPlayed: boolean;
      championName: string | null;
      championColor: string | null;
      registrationClosed: boolean;
      totalPlayers: number;
    }>(
      `WITH m AS (
         SELECT x.id, x.league_id, x.stage, x.match_date, x.created_at, x.winner_team_id,
                coalesce(sc.summary->>'phase' IN ('live', 'break'), false) AS is_live,
                (coalesce(x.team1_score, '') <> '' OR coalesce(x.team2_score, '') <> ''
                  OR x.winner_team_id IS NOT NULL) AS has_result
           FROM matches x
           LEFT JOIN match_scorecards sc ON sc.match_id = x.id
          WHERE x.league_id IN (:leagueIds)
       ), player_counts AS (
         SELECT league_id,
                count(*)::int AS registered,
                count(*) FILTER (WHERE team_id IS NOT NULL AND sold_price > 0)::int AS sold,
                count(*) FILTER (WHERE team_id IS NULL AND is_unsold IS NOT TRUE)::int AS available
           FROM players WHERE league_id IN (:leagueIds) GROUP BY league_id
       ), team_counts AS (
         SELECT league_id, count(*)::int AS teams
           FROM teams WHERE league_id IN (:leagueIds) GROUP BY league_id
       ), match_counts AS (
         SELECT league_id,
                count(*)::int AS matches,
                count(*) FILTER (WHERE is_live OR has_result)::int AS started,
                count(*) FILTER (WHERE has_result AND NOT is_live)::int AS played,
                min(match_date) FILTER (
                  WHERE NOT has_result AND match_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date
                )::text AS next_match_date
           FROM m GROUP BY league_id
       ), finals AS (
         SELECT DISTINCT ON (league_id) league_id, winner_team_id
           FROM m WHERE stage = 'final' AND has_result AND NOT is_live
          ORDER BY league_id, match_date DESC NULLS FIRST, created_at DESC, id DESC
       )
       SELECT l.id                       AS "leagueId",
              coalesce(p.registered, 0)  AS registered,
              coalesce(p.sold, 0)        AS sold,
              coalesce(p.available, 0)   AS available,
              coalesce(t.teams, 0)       AS teams,
              coalesce(mc.matches, 0)    AS matches,
              coalesce(mc.started, 0)    AS started,
              coalesce(mc.played, 0)     AS "matchesPlayed",
              mc.next_match_date         AS "nextMatchDate",
              f.league_id IS NOT NULL    AS "finalPlayed",
              w.name                     AS "championName",
              w.color_hex                AS "championColor",
              l.registration_closed      AS "registrationClosed",
              l.total_players            AS "totalPlayers"
         FROM leagues l
         LEFT JOIN player_counts p  ON p.league_id = l.id
         LEFT JOIN team_counts   t  ON t.league_id = l.id
         LEFT JOIN match_counts  mc ON mc.league_id = l.id
         LEFT JOIN finals        f  ON f.league_id = l.id
         LEFT JOIN teams         w  ON w.id = f.winner_team_id
        WHERE l.id IN (:leagueIds)`,
      { replacements: { leagueIds }, type: QueryTypes.SELECT }
    ),
    AuctionLiveModel.findAll({
      where: { leagueId: { [Op.in]: leagueIds } },
      attributes: ['leagueId', 'state', 'updatedAt'],
      raw: true,
    }),
  ]);
  const live = new Map(liveRows.map((r) => [r.leagueId as string, toLiveSummary(r.state, r.updatedAt)]));

  return Object.fromEntries(rows.map(({ leagueId, started, finalPlayed, championName, championColor, registrationClosed, totalPlayers, ...counts }) => {
    const liveAuction = live.get(leagueId) ?? null;
    const status = deriveTournamentStatus(
      {
        liveAuction,
        soldPlayers: { length: counts.sold },
        auctionStatus: counts.sold === 0 ? 'not-started' : counts.available > 0 ? 'in-progress' : 'complete',
        registrationClosed,
        totalPlayers,
        registeredPlayers: counts.registered,
      },
      started > 0 ? [{ status: 'live' }] : [],
      finalPlayed,
    );
    const champion = championName ? { name: championName, colorHex: championColor ?? '#64748b' } : null;
    return [leagueId, { ...counts, status, champion, liveAuction }];
  }));
}

/**
 * Each league's highest buy, keyed by league id, picked the way the Tournament
 * Hub picks it from `soldPlayers`: a card on a team for a price, dearest first.
 * Leagues with no sale are absent. Only names and the price, which a public
 * league already shows on its hub, so callers must pass public leagues alone.
 */
export async function getLeagueTopBuys(leagueIds: string[]): Promise<Record<string, LeagueTopBuy>> {
  if (leagueIds.length === 0) return {};
  const rows = await sequelize.query<LeagueTopBuy & { leagueId: string }>(
    `SELECT DISTINCT ON (p.league_id)
            p.league_id   AS "leagueId",
            p.name        AS name,
            t.name        AS "teamName",
            p.sold_price  AS price
       FROM players p
       LEFT JOIN teams t ON t.id = p.team_id
      WHERE p.league_id IN (:leagueIds) AND p.team_id IS NOT NULL AND p.sold_price > 0
      ORDER BY p.league_id, p.sold_price DESC, p.created_at, p.id`,
    { replacements: { leagueIds }, type: QueryTypes.SELECT }
  );
  return Object.fromEntries(rows.map(({ leagueId, ...buy }) => [leagueId, buy]));
}

// ── Matches ───────────────────────────────────────────────────────────────────

/**
 * A league's matches, newest first, each with its ball-by-ball summary when it
 * has a scorecard. The summary is the small cached column, never the event log,
 * so a long season of scored matches still costs one light query here.
 *
 * Knockout sides waiting on a result come back as the real team once it's
 * decided (see bracket.ts); until then `team1Id`/`team2Id` hold the slot.
 */
export async function getMatches(leagueId: string): Promise<Match[]> {
  const [rows, cards] = await Promise.all([
    MatchModel.findAll({ where: { leagueId }, order: [['matchDate', 'DESC'], ['createdAt', 'DESC']] }),
    MatchScorecardModel.findAll({ where: { leagueId }, attributes: ['matchId', 'summary'], raw: true }),
  ]);
  const summaries = new Map(cards.map((c) => [c.matchId as string, (c.summary as MatchScoreSummary | null) ?? null]));
  const matches = rows.map((row) => ({ ...toMatch(row), scoring: summaries.get(row.id) ?? null }));
  return matches.some(hasOpenSlot) ? resolveMatchTeams(matches, await getTeams(leagueId)) : matches;
}

/** One match, only if it belongs to this league. */
export async function getMatch(leagueId: string, matchId: string): Promise<Match | null> {
  const row = await MatchModel.findOne({ where: { id: matchId, leagueId } });
  if (!row) return null;
  const match = toMatch(row);
  if (!hasOpenSlot(match)) return match;
  // Who fills a slot depends on the league's other results
  return (await getMatches(leagueId)).find((m) => m.id === matchId) ?? null;
}

export async function createMatch(data: Omit<Match, 'id' | 'createdAt' | 'stage'> & { stage?: MatchStage | null }): Promise<Match> {
  const row = await MatchModel.create({
    id:           uuidv4(),
    leagueId:     data.leagueId,
    team1Id:      data.team1Id,
    team2Id:      data.team2Id,
    team1Score:   data.team1Score ?? null,
    team2Score:   data.team2Score ?? null,
    winnerTeamId: data.winnerTeamId ?? null,
    matchDate:    data.matchDate ?? null,
    stage:        data.stage ?? null,
  });
  return toMatch(row);
}

/**
 * Tags a match with its stage (or back to the league stage with null). Scoped
 * to the league like `deleteMatch`. A decided `final` is what the Tournament
 * Hub crowns its champion from.
 */
export async function setMatchStage(leagueId: string, matchId: string, stage: MatchStage | null): Promise<Match | null> {
  const row = await MatchModel.findOne({ where: { id: matchId, leagueId } });
  if (!row) return null;
  await row.update({ stage });
  return toMatch(row);
}

/**
 * Names the teams of a knockout match by hand: for a place the table can't
 * settle, or a match it waited on that was tied or deleted. Refused once the
 * match has a result or a scorecard, whose squads are already those teams.
 * The row lock makes a scorer starting at the same moment wait, and
 * `saveScorecard` then writes the teams it was set up with.
 */
export async function setMatchTeams(
  leagueId: string,
  matchId: string,
  sides: { team1Id?: string; team2Id?: string },
): Promise<'ok' | 'missing' | 'started' | 'not-knockout' | 'same-team'> {
  const current = await getMatch(leagueId, matchId);
  return sequelize.transaction(async (t) => {
    const row = await MatchModel.findOne({ where: { id: matchId, leagueId }, transaction: t, lock: t.LOCK.UPDATE });
    if (!row || !current) return 'missing';
    if (!row.stage) return 'not-knockout';
    if (row.team1Score || row.team2Score || row.winnerTeamId) return 'started';
    if (await MatchScorecardModel.findOne({ where: { matchId }, attributes: ['matchId'], transaction: t })) return 'started';
    if ((sides.team1Id ?? current.team1Id) === (sides.team2Id ?? current.team2Id)) return 'same-team';
    await row.update(sides, { transaction: t });
    return 'ok';
  });
}

/**
 * Inserts a generated fixture list in one statement. Winner/loser slots point
 * at matches by position in the list and are bound to the new ids here. `createdAt` is staggered a
 * millisecond per fixture, in the order given: undated fixtures have nothing
 * else to sort on, and identical stamps would shuffle the rounds.
 */
export async function createMatches(
  leagueId: string,
  fixtures: { team1Id: string; team2Id: string; matchDate: string | null; stage?: MatchStage | null }[],
): Promise<Match[]> {
  const base = Date.now();
  const ids = fixtures.map(() => uuidv4());
  const rows = await MatchModel.bulkCreate(fixtures.map((f, i) => ({
    id:        ids[i],
    leagueId,
    team1Id:   bindSlot(f.team1Id, (n) => ids[n]),
    team2Id:   bindSlot(f.team2Id, (n) => ids[n]),
    matchDate: f.matchDate,
    stage:     f.stage ?? null,
    createdAt: new Date(base + i),
  })));
  return rows.map(toMatch);
}

export async function updateMatch(id: string, data: Partial<Omit<Match, 'id' | 'leagueId' | 'createdAt'>>): Promise<Match | null> {
  const row = await MatchModel.findByPk(id);
  if (!row) return null;
  await row.update(data);
  return toMatch(row);
}

/** Scoped to the league, so a manager of one league can't delete another's match by id. */
export async function deleteMatch(leagueId: string, id: string): Promise<boolean> {
  const deleted = await MatchModel.destroy({ where: { id, leagueId } });
  return deleted > 0;
}

// ── Live scoring ──────────────────────────────────────────────────────────────
// One scorecard per match: the event log the scoring engine replays. Route
// handlers validate a write by replaying it *before* it reaches here, and pass
// in what the replay derived (summary, player lines, the result for the match
// row) — this layer stores, it doesn't judge cricket.

function toScorecard(row: MatchScorecardModel): MatchScorecard {
  return {
    matchId:   row.matchId!,
    leagueId:  row.leagueId!,
    setup:     row.setup as MatchSetup,
    events:    (row.events ?? []) as ScoringEvent[],
    version:   row.version ?? 0,
    phase:     (row.phase ?? 'pre') as MatchScorecard['phase'],
    updatedAt: row.updatedAt?.toISOString() ?? new Date().toISOString(),
  };
}

export async function getScorecard(matchId: string): Promise<MatchScorecard | null> {
  const row = await MatchScorecardModel.findByPk(matchId);
  return row ? toScorecard(row) : null;
}

/**
 * The match centre payload: the fixture with both teams' names and colours,
 * plus its scorecard if it has one. Null when the match isn't in this league.
 */
export async function getMatchCentre(leagueId: string, matchId: string): Promise<MatchCentre | null> {
  const [league, match, card] = await Promise.all([
    getLeague(leagueId),
    getMatch(leagueId, matchId),
    MatchScorecardModel.findOne({ where: { matchId, leagueId } }),
  ]);
  if (!league || !match) return null;
  const scorecard = card ? toScorecard(card) : null;
  const [teams, numbers, photos] = await Promise.all([
    TeamModel.findAll({ where: { id: [match.team1Id, match.team2Id] } }),
    hasOpenSlot(match) ? getMatches(leagueId).then(matchNumbers) : new Map<string, number>(),
    scorecardPhotos(leagueId, scorecard),
  ]);
  const team = (id: string) => {
    const t = teams.find((x) => x.id === id);
    return { id, name: t?.name ?? openSlotLabel(id, numbers) ?? 'Unknown team', colorHex: t?.colorHex ?? '#64748b', logoUrl: t?.logoUrl ?? '' };
  };
  return {
    match: {
      id: match.id,
      leagueId,
      leagueName: league.name,
      matchDate: match.matchDate,
      team1: team(match.team1Id),
      team2: team(match.team2Id),
      team1Score: match.team1Score,
      team2Score: match.team2Score,
      winnerTeamId: match.winnerTeamId,
    },
    scorecard,
    photos,
  };
}

/**
 * The card photos of everyone in a scorecard — the playing squads plus anyone
 * added mid-match. Scoped to the league, so a legacy borrowed card never draws
 * another league's photo onto this one's public page.
 */
async function scorecardPhotos(leagueId: string, scorecard: MatchScorecard | null): Promise<Record<string, string>> {
  if (!scorecard) return {};
  const ids = new Set<string>();
  for (const side of scorecard.setup.sides) for (const p of side.players) ids.add(p.id);
  for (const e of scorecard.events) if (e.type === 'add_player') ids.add(e.player.id);
  const cardIds = [...ids].filter((id) => !id.startsWith('guest:'));
  if (cardIds.length === 0) return {};
  const rows = await PlayerModel.findAll({ where: { id: cardIds, leagueId }, attributes: ['id', 'photo'] });
  return Object.fromEntries(rows.filter((r) => r.photo).map((r) => [r.id, r.photo]));
}

/** What a write derived from the log it is about to store. */
export interface ScorecardDerived {
  phase: MatchScorecard['phase'];
  summary: MatchScoreSummary;
  playerLines: PlayerMatchLine[];
  /** The result for the match row; null while unfinished. */
  matchResult: { team1Score: string | null; team2Score: string | null; winnerTeamId: string | null } | null;
}

/** The write was built on a version someone else has since replaced. */
export class ScorecardConflictError extends Error {
  readonly current: MatchScorecard | null;
  constructor(current: MatchScorecard | null) {
    super('The scorecard was updated somewhere else');
    this.current = current;
  }
}

/**
 * Stores a scorecard's log if it is still at `baseVersion`, and keeps the
 * match row's result in step: written when the match finishes, cleared again
 * if an undo un-finishes it. One transaction, so the points table never sees a
 * result the scorecard doesn't.
 *
 * `setup` is the setup the events were replayed under. It is written only
 * with `writeSetup` — before the first ball, which the handler checks.
 */
export async function saveScorecard(input: {
  leagueId: string;
  matchId: string;
  baseVersion: number;
  setup: MatchSetup;
  writeSetup: boolean;
  events: ScoringEvent[];
  derived: ScorecardDerived;
  userId: string;
}): Promise<MatchScorecard> {
  const { leagueId, matchId, baseVersion, setup, writeSetup, events, derived, userId } = input;
  return sequelize.transaction(async (t) => {
    const now = new Date();
    const values = {
      events, phase: derived.phase, summary: derived.summary, playerLines: derived.playerLines,
      updatedBy: userId, updatedAt: now, version: baseVersion + 1,
      ...(writeSetup ? { setup } : {}),
    };
    let wasCompleted = false;
    if (baseVersion === 0) {
      // First save: there's no row to version against, so the primary key is
      // the guard — a second scorer racing to start the same match conflicts.
      const [, created] = await MatchScorecardModel.findOrCreate({
        where: { matchId },
        defaults: { matchId, leagueId, setup, ...values },
        transaction: t,
      });
      if (!created) throw new ScorecardConflictError(await getScorecard(matchId));
    } else {
      const before = await MatchScorecardModel.findOne({
        where: { matchId, leagueId }, attributes: ['phase', 'version'], transaction: t, lock: t.LOCK.UPDATE,
      });
      if (!before || before.version !== baseVersion) {
        throw new ScorecardConflictError(before ? await getScorecard(matchId) : null);
      }
      wasCompleted = before.phase === 'completed';
      await MatchScorecardModel.update(values, { where: { matchId, version: baseVersion }, transaction: t });
    }

    if (writeSetup) {
      // A knockout's sides may still be slots on the row; from here they are
      // these two teams, whatever later happens to the results they came from.
      await MatchModel.update(
        { team1Id: setup.sides[0].teamId, team2Id: setup.sides[1].teamId },
        { where: { id: matchId, leagueId }, transaction: t },
      );
    }

    if (derived.matchResult) {
      await MatchModel.update(derived.matchResult, { where: { id: matchId, leagueId }, transaction: t });
    } else if (wasCompleted) {
      await MatchModel.update(
        { team1Score: null, team2Score: null, winnerTeamId: null },
        { where: { id: matchId, leagueId }, transaction: t },
      );
    }

    return {
      matchId, leagueId, setup, events,
      version: baseVersion + 1,
      phase: derived.phase,
      updatedAt: now.toISOString(),
    };
  });
}

/**
 * Throws a scorecard away. A result it wrote onto the match row goes with it,
 * so the fixture is back to unplayed rather than keeping a score nobody can
 * see the balls behind.
 */
export async function deleteScorecard(leagueId: string, matchId: string): Promise<boolean> {
  return sequelize.transaction(async (t) => {
    const row = await MatchScorecardModel.findOne({ where: { matchId, leagueId }, attributes: ['phase'], transaction: t });
    if (!row) return false;
    await MatchScorecardModel.destroy({ where: { matchId, leagueId }, transaction: t });
    if (row.phase === 'completed') {
      await MatchModel.update(
        { team1Score: null, team2Score: null, winnerTeamId: null },
        { where: { id: matchId, leagueId }, transaction: t },
      );
    }
    return true;
  });
}

/**
 * Every scored match's player lines in a league, for the batting, bowling and
 * fielding tables. Reads the cached lines, not the logs.
 */
export async function getLeagueScoredLines(leagueId: string): Promise<ScoredMatchLines[]> {
  const rows = await MatchScorecardModel.findAll({
    where: { leagueId, phase: { [Op.ne]: 'pre' } },
    attributes: ['matchId', 'summary', 'playerLines'],
    raw: true,
  });
  return rows
    .filter((r) => Array.isArray(r.playerLines))
    .map((r) => ({
      matchId: r.matchId as string,
      ballsPerOver: (r.summary as MatchScoreSummary | null)?.ballsPerOver ?? 6,
      lines: r.playerLines as PlayerMatchLine[],
      summary: (r.summary as MatchScoreSummary | null) ?? null,
    }));
}

// ── User Profiles ─────────────────────────────────────────────────────────────

export async function getProfile(userId: string): Promise<UserProfile | null> {
  const row = await UserModel.findByPk(userId);
  return row ? toProfile(row) : null;
}

export async function setProfile(
  userId: string, email: string,
  data: Omit<UserProfile, 'userId' | 'updatedAt' | 'profilePublic'>
): Promise<UserProfile> {
  const [row] = await UserModel.upsert({
    id:               userId, email,
    name:             data.name,
    photo:            data.photo,
    battingType:      data.battingType,
    bowlingType:      data.bowlingType,
    role:             data.role,
    isWicketKeeper:   data.isWicketKeeper,
    contactNumber:    data.contactNumber ?? null,
    idProofType:      data.idProofType ?? null,
    idProofUrl:       data.idProofUrl ?? null,
    profileCompleted: true,
  });
  return toProfile(row)!;
}

export async function updateProfile(
  userId: string, email: string,
  data: Partial<Omit<UserProfile, 'userId' | 'updatedAt' | 'profilePublic'>>
): Promise<UserProfile | null> {
  const row = await UserModel.findByPk(userId);
  if (!row) return null;
  await row.update({
    email,
    name:             data.name ?? row.name,
    photo:            data.photo ?? row.photo,
    battingType:      data.battingType ?? row.battingType,
    bowlingType:      data.bowlingType ?? row.bowlingType,
    role:             data.role ?? row.role,
    isWicketKeeper:   data.isWicketKeeper ?? row.isWicketKeeper,
    contactNumber:    data.contactNumber ?? row.contactNumber,
    idProofType:      data.idProofType ?? row.idProofType,
    idProofUrl:       data.idProofUrl ?? row.idProofUrl,
    profileCompleted: true,
  });
  return toProfile(row)!;
}

/**
 * Show or hide this account in organizers' account search. Its own setter,
 * not part of `setProfile`, so saving the cricket profile can never flip it.
 * False when the account row doesn't exist yet.
 */
export async function setProfilePublic(userId: string, profilePublic: boolean): Promise<boolean> {
  const [updated] = await UserModel.update({ profilePublic }, { where: { id: userId } });
  return updated > 0;
}

// ── Account deletion ──────────────────────────────────────────────────────────

export async function getAccountDeletionPreview(userId: string): Promise<AccountDeletionPreview> {
  const [leagues, [{ count }]] = await Promise.all([
    sequelize.query<{ id: string; name: string; playerCount: number }>(
      `SELECT l.id, l.name, (SELECT COUNT(*)::int FROM players p WHERE p.league_id = l.id) AS "playerCount"
         FROM leagues l WHERE l.creator_id = :userId ORDER BY l.created_at DESC`,
      { replacements: { userId }, type: QueryTypes.SELECT },
    ),
    sequelize.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM players p JOIN leagues l ON l.id = p.league_id
        WHERE p.user_id = :userId AND l.creator_id <> :userId`,
      { replacements: { userId }, type: QueryTypes.SELECT },
    ),
  ]);
  return { leagues, otherLeagueCards: count };
}

/**
 * Delete an account and everything that is only its own. The foreign keys do
 * most of it: the leagues it created cascade (with their teams, cards,
 * matches and ledgers), as do its co-organizer seats, badges, streaks and
 * activity log, while its cards in other people's leagues and its ledger edits
 * fall back to SET NULL, so those leagues keep their records. Its support and
 * updates conversations are removed here, since the platform's membership
 * would otherwise keep them alive in the owner's inbox.
 *
 * Returns what the caller tidies up once the rows are gone (the email for
 * outside lists, hub slugs to revalidate, image URLs for `cleanupImages`), or
 * null when the account doesn't exist.
 */
export async function deleteAccount(userId: string): Promise<{
  email: string;
  leagueSlugs: string[];
  imageUrls: string[];
} | null> {
  return sequelize.transaction(async (transaction) => {
    const user = await UserModel.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user) return null;

    const opts = { replacements: { userId }, type: QueryTypes.SELECT, transaction } as const;
    const leagues = await sequelize.query<{ id: string; slug: string | null; logo_url: string | null }>(
      `SELECT id, slug, logo_url FROM leagues WHERE creator_id = :userId`, opts,
    );
    // The same images the league DELETE collects, gathered before the cascade
    const leagueImages = await sequelize.query<{ url: string }>(
      `SELECT p.photo AS url FROM players p JOIN leagues l ON l.id = p.league_id WHERE l.creator_id = :userId
       UNION SELECT p.payment_proof_url FROM players p JOIN leagues l ON l.id = p.league_id WHERE l.creator_id = :userId`,
      opts,
    );
    const conversations = await sequelize.query<{ id: string; photo: string | null }>(
      `SELECT c.id, c.photo FROM conversations c
         JOIN conversation_members cm ON cm.conversation_id = c.id AND cm.user_id = :userId
        WHERE ${PLATFORM_KINDS_SQL}`,
      opts,
    );
    const conversationIds = conversations.map((c) => c.id);
    const chatImages = conversationIds.length
      ? await sequelize.query<{ url: string }>(
          `SELECT attachment_url AS url FROM messages WHERE conversation_id IN (:conversationIds)
           UNION SELECT card->>'photo' FROM messages WHERE conversation_id IN (:conversationIds)`,
          { replacements: { conversationIds }, type: QueryTypes.SELECT, transaction },
        )
      : [];

    if (conversationIds.length) {
      await sequelize.query(`DELETE FROM conversations WHERE id IN (:conversationIds)`, {
        replacements: { conversationIds }, transaction,
      });
    }
    await user.destroy({ transaction });

    return {
      email: user.email,
      leagueSlugs: leagues.map((l) => l.slug).filter((s): s is string => !!s),
      imageUrls: [
        user.photo, user.idProofUrl,
        ...leagues.map((l) => l.logo_url),
        ...leagueImages.map((r) => r.url),
        ...conversations.map((c) => c.photo),
        ...chatImages.map((r) => r.url),
      ].filter((u): u is string => !!u),
    };
  });
}

// ── Image cleanup ─────────────────────────────────────────────────────────────

/**
 * Delete Cloudinary assets that are no longer referenced anywhere.
 *
 * Photo URLs are shared across records (joining a league copies the profile
 * photo URL onto the player card), so an asset is only destroyed once no
 * player, user profile, or league logo still points at it. Best-effort:
 * failures are logged, never thrown.
 */
// ── Identity proof ─────────────────────────────────────────────────────
// The document lives on the user, uploaded once from their profile. Both
// functions here return organizer-grade PII, so their callers gate on
// `requireLeagueManager` — nothing below authorizes itself.

/** Whether this account has an identity document on file. Null userId → false. */
export async function hasIdentityProof(userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  const row = await UserModel.findByPk(userId, { attributes: ['idProofUrl'] });
  return !!row?.idProofUrl;
}

/**
 * The organizer's document register for one league: every player card with its
 * entry-fee receipt, and the identity document from the account it belongs to.
 *
 * The payment receipt is a column on the card, so it comes back with the first
 * query. The identity document isn't — it lives on the user — so it takes a
 * second lookup, keyed on the account ids actually present rather than joined,
 * because there is no Player↔User association. Two round trips however many
 * players a league has. Cards sharing an account (the same person registered
 * twice) resolve to the same ID, which is correct; their receipts stay separate,
 * which is also correct.
 *
 * Only a card with `idProofShared` reads its account's document: one the
 * player registered themselves. An organizer can link a card to any account by
 * typing its email, and that must not hand them a stranger's government ID.
 */
export async function getLeagueDocuments(leagueId: string): Promise<PlayerDocuments[]> {
  const players = await PlayerModel.findAll({
    where: { leagueId },
    attributes: ['id', 'name', 'photo', 'userId', 'idProofShared', 'paymentProofUrl', 'paymentReceived', 'teamId', 'contactNumber'],
    order: [['createdAt', 'ASC']],
  });
  if (players.length === 0) return [];

  const sharedUserId = (p: PlayerModel) => (p.idProofShared ? p.userId : null);
  const userIds = [...new Set(players.map(sharedUserId).filter((v): v is string => !!v))];
  const users = userIds.length
    ? await UserModel.findAll({
        where: { id: { [Op.in]: userIds } },
        attributes: ['id', 'idProofType', 'idProofUrl', 'updatedAt'],
      })
    : [];
  const userById = Object.fromEntries(users.map((u) => [u.id, u]));

  return players.map((p) => {
    const ownerId = sharedUserId(p);
    const owner = ownerId ? userById[ownerId] : undefined;
    return {
      playerId:       p.id,
      playerName:     p.name,
      photo:          p.photo ?? '',
      linked:         !!owner,
      idProofType:    (owner?.idProofType ?? null) as IdProofType | null,
      idProofUrl:     owner?.idProofUrl || null,
      idSubmittedAt:  owner?.idProofUrl ? (owner.updatedAt?.toISOString() ?? null) : null,
      paymentProofUrl: p.paymentProofUrl || null,
      paymentReceived: p.paymentReceived,
      teamId:         p.teamId ?? null,
      contactNumber:  p.contactNumber ?? null,
    };
  });
}

/**
 * Tick (or untick) the organizer's confirmation that a player's entry fee
 * arrived. Scoped by league as well as card id, so a manager of one league
 * can't flip a card that lives in another; returns false when the card isn't
 * in this league, which the route answers as a 404.
 */
export async function setPlayerPaymentReceived(
  leagueId: string,
  playerId: string,
  received: boolean
): Promise<boolean> {
  const [updated] = await PlayerModel.update(
    { paymentReceived: received },
    { where: { id: playerId, leagueId } }
  );
  return updated > 0;
}

export async function cleanupImages(urls: Array<string | null | undefined>): Promise<void> {
  const { deleteFromCloudinary, cloudinaryPublicId } = await import('./cloudinary');
  const candidates = [...new Set(urls.filter((u): u is string => !!u && !!cloudinaryPublicId(u)))];

  await Promise.allSettled(
    candidates.map(async (url) => {
      // Every column that can hold an uploaded image must be listed here. An
      // anonymous card holder can set their card's photo to any of our URLs
      // and then replace it, so a column missing from this check is one whose
      // images a stranger can delete — a league's hub cover, a chat picture.
      const [{ used }] = await sequelize.query<{ used: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM players WHERE photo = :url OR payment_proof_url = :url)
             OR EXISTS (SELECT 1 FROM users WHERE photo = :url OR id_proof_url = :url)
             OR EXISTS (SELECT 1 FROM leagues WHERE logo_url = :url OR cover_url = :url)
             OR EXISTS (SELECT 1 FROM team_officials WHERE photo = :url)
             OR EXISTS (SELECT 1 FROM teams WHERE logo_url = :url)
             OR EXISTS (SELECT 1 FROM sponsors WHERE logo_url = :url)
             OR EXISTS (SELECT 1 FROM conversations WHERE photo = :url)
             OR EXISTS (SELECT 1 FROM messages WHERE attachment_url = :url OR card->>'photo' = :url)
             OR EXISTS (SELECT 1 FROM broadcasts WHERE attachment_url = :url) AS used`,
        { replacements: { url }, type: QueryTypes.SELECT },
      );
      if (!used) await deleteFromCloudinary(url);
    })
  );
}

// ── Rewards: streaks and badges ───────────────────────────────────────────────
// Badges are derived from tables the app already keeps, so nothing on a hot
// path (a sale, a match result) has to remember to award one. These three
// functions are the whole database side; `rewards.ts` composes them with the
// catalog in `badges.ts`.

/** Weeks start on Monday, and days at midnight, in this zone — the app's players are in India. */
const STREAK_TIME_ZONE = 'Asia/Kolkata';
/** Bits of week history kept in `user_streaks.history`. Must stay under 53. */
const STREAK_HISTORY_WEEKS = 52;

export interface StreakState {
  current: number;
  longest: number;
  /** Week bitmask, bit 0 = this week. */
  history: number;
}

/**
 * Count the current week towards the user's weekly streak, and return it.
 *
 * One statement, whatever the history: a visit in the week right after the last
 * counted one extends the run, a longer gap restarts it at 1, and `history`
 * shifts left by the gap with bit 0 set. Bits are masked *before* the shift so
 * nothing ever reaches the sign bit. Repeat visits within a week match the
 * `WHERE` and write nothing, which is why this is safe to call on every
 * check-in.
 *
 * When that no-op happens the upsert returns no row, so the fallback branch
 * reads the stored one. Its snapshot predates any concurrent insert, which is
 * the one case that can come back empty — and a first-ever visit is a
 * one-week streak anyway.
 */
export async function recordWeeklyActivity(userId: string): Promise<StreakState> {
  const gap = '((EXCLUDED.last_period - s.last_period) / 7)';
  const rows = await sequelize.query<{ current_count: number; longest_count: number; history: string }>(
    `WITH this_week AS (
       SELECT date_trunc('week', now() AT TIME ZONE :tz)::date AS d
     ),
     counted AS (
       INSERT INTO user_streaks AS s (user_id, kind, current_count, longest_count, last_period, history, updated_at)
       SELECT :userId, 'weekly', 1, 1, d, 1, now() FROM this_week
       ON CONFLICT (user_id, kind) DO UPDATE SET
         current_count = CASE WHEN s.last_period = EXCLUDED.last_period - 7 THEN s.current_count + 1 ELSE 1 END,
         longest_count = GREATEST(
           s.longest_count,
           CASE WHEN s.last_period = EXCLUDED.last_period - 7 THEN s.current_count + 1 ELSE 1 END
         ),
         history = CASE
           WHEN ${gap} >= ${STREAK_HISTORY_WEEKS} THEN 1
           ELSE ((s.history & ((1::bigint << (${STREAK_HISTORY_WEEKS} - ${gap})) - 1)) << ${gap}) | 1
         END,
         last_period = EXCLUDED.last_period,
         updated_at  = now()
       WHERE s.last_period < EXCLUDED.last_period
       RETURNING s.current_count, s.longest_count, s.history
     )
     SELECT current_count, longest_count, history::text AS history FROM counted
     UNION ALL
     SELECT current_count, longest_count, history::text AS history
       FROM user_streaks
      WHERE user_id = :userId AND kind = 'weekly' AND NOT EXISTS (SELECT 1 FROM counted)`,
    { replacements: { userId, tz: STREAK_TIME_ZONE }, type: QueryTypes.SELECT }
  );
  const row = rows[0];
  if (!row) return { current: 1, longest: 1, history: 1 };
  return {
    current: Number(row.current_count),
    longest: Number(row.longest_count),
    history: Number(row.history),
  };
}

/**
 * This week's days, Monday first (India time, like the streak): which ones the
 * account was active on, and which one is today. Today is always counted —
 * this runs on the account's own request, whose `user_active_days` row is
 * written after the response and may not be there yet.
 */
export async function getActiveWeekdays(userId: string): Promise<{ days: boolean[]; today: number }> {
  const rows = await sequelize.query<{ dow: number; today: number }>(
    `WITH now_ist AS (SELECT (now() AT TIME ZONE :tz)::date AS d)
     SELECT EXTRACT(ISODOW FROM a.day)::int AS dow, EXTRACT(ISODOW FROM n.d)::int AS today
       FROM now_ist n
       LEFT JOIN user_active_days a
         ON a.user_id = :userId AND a.day >= date_trunc('week', n.d)::date AND a.day <= n.d`,
    { replacements: { userId, tz: STREAK_TIME_ZONE }, type: QueryTypes.SELECT }
  );
  const today = Number(rows[0]?.today ?? 1) - 1;
  const days = Array.from({ length: 7 }, (_, i) => i === today);
  for (const r of rows) if (r.dow != null) days[Number(r.dow) - 1] = true;
  return { days, today };
}

/**
 * Every metric `getRewardMetrics` reads. A `Record` rather than a list so the
 * compiler rejects a `StoredRewardMetrics` key that the query forgot — each one
 * must also be a column alias in the SELECT below, spelled the same.
 */
const STORED_METRICS: Record<keyof StoredRewardMetrics, true> = {
  cards: true, profileCompleted: true, idProofOnFile: true, uploadedPhotos: true,
  feesConfirmed: true, leaguesJoined: true, clubLoyalty: true, earlyBirds: true,
  playerManager: true, timesBought: true, bestPurseShare: true, recordBuys: true,
  steals: true, iconPicks: true, matchesPlayed: true, matchWins: true, tableTops: true,
  invincibles: true, certificates: true,
  contactOnFile: true, organizersPlayedFor: true, biggestLeagueJoined: true,
  publicLeaguesJoined: true, lastManIn: true, earlyCards: true, partnerLeagues: true,
  teammates: true, receiptsAttached: true,
  franchiseBuys: true, premiumBuys: true, unsoldCount: true, paceBuys: true, spinBuys: true,
  keeperBuys: true, batterBuys: true, allRounderBuys: true, bowlerBuys: true, leftHandBuys: true,
  broadcastBuys: true,
  bestTeamScore: true, bigWins: true, ties: true, runnerUps: true, weekendMatches: true,
  monsoonMatches: true, winterMatches: true, summerMatches: true, rivalMeetings: true,
  teamPoints: true,
  leaguesCreated: true, publicLeagues: true, leaguesWithLogo: true, proofLeagues: true,
  fullHouses: true, biggestLeague: true, teamsBuilt: true, officialsAdded: true,
  sponsorsAdded: true, coOrganizersAdded: true, coOrganizing: true, auctionsRun: true,
  playersSold: true, soldOuts: true, feesConfirmedForLeagues: true, ledgersPublished: true,
  resultsRecorded: true, certificatesReleased: true,
  closedRegistrations: true, pickPlans: true, templatesUsed: true, rapidFills: true,
  fullStrengths: true, fixturesScheduled: true, seasonsCompleted: true, distinctPlayers: true,
  returningPlayers: true, maxSponsorsInLeague: true, iconsNamed: true, broadcasts: true,
  biggestAuction: true, allPaidLeagues: true, staffedLeagues: true, leagueAgeDays: true,
};

/**
 * Everything a badge can be earned on, for one user, in one round trip.
 *
 * Every sub-select starts from this user — their cards (`players.user_id`) or
 * their leagues (`leagues.creator_id`) — and reaches the rest through
 * `league_id` indexes, so the cost tracks this user's history rather than the
 * platform's. The definitions match the rest of the app: a *buy* is a non-icon
 * card on a team at a price (the bid leaderboard's rule), a match counts once it
 * has a score or a winner, and the points table is `calcStandings`' — 2 for a
 * win, 1 each for a tie or no-result.
 *
 * Scores are free text an organizer types ("152/6", "152/6 (20)"), so the
 * scoring badges read only the leading run total and skip anything that has
 * none. A match's date is its `match_date`, or the day it was recorded.
 *
 * Three metrics come back raw for `rewards.ts` to measure:
 * - `pickSequence` — one character per auction held in a league this user had
 *   a card in, '1' when they were picked (bought or icon), oldest first. League
 *   creation date stands in for the auction date, which isn't stored.
 * - `winSequences` — one run of results per team this user played for, '1' for
 *   a win, in match order.
 * - `months` — every 'YYYY-MM' in which a league this user played in started.
 */
export async function getRewardMetrics(
  userId: string
): Promise<{ metrics: StoredRewardMetrics; pickSequence: string; winSequences: string[]; months: string[] }> {
  const PLAYED = `(m.winner_team_id IS NOT NULL
                   OR nullif(m.team1_score, '') IS NOT NULL
                   OR nullif(m.team2_score, '') IS NOT NULL)`;
  const [row] = await sequelize.query<Record<string, number | string | null>>(
    `WITH me AS (
       SELECT profile_completed, id_proof_url, contact_number FROM users WHERE id = :userId
     ),
     cards AS (
       SELECT p.id,
              p.league_id,
              p.team_id,
              p.is_icon,
              p.is_unsold,
              p.sold_price,
              p.photo,
              p.role,
              p.batting_type,
              p.bowling_type,
              p.is_wicket_keeper,
              p.payment_received,
              p.payment_proof_url,
              p.created_at,
              (p.team_id IS NOT NULL AND p.sold_price > 0 AND NOT p.is_icon) AS bought,
              CASE WHEN p.sold_price > 0 AND t.budget > 0 THEN p.sold_price::float8 / t.budget END AS purse_share,
              l.creator_id,
              l.total_players,
              l.is_public AS league_public,
              l.created_at AS league_created_at,
              l.certificates_released_at IS NOT NULL AS certified
         FROM players p
         JOIN leagues l ON l.id = p.league_id
         LEFT JOIN teams t ON t.id = p.team_id
        WHERE p.user_id = :userId
     ),
     auctions AS (
       SELECT c.league_id,
              bool_or(c.bought OR (c.is_icon AND c.team_id IS NOT NULL)) AS picked,
              min(c.league_created_at) AS held_at
         FROM cards c
        WHERE EXISTS (
          SELECT 1 FROM players s
           WHERE s.league_id = c.league_id AND s.team_id IS NOT NULL AND s.sold_price > 0
        )
        GROUP BY c.league_id
     ),
     -- Played matches in the leagues where this user is on a team
     results AS (
       SELECT m.id, m.league_id, m.team1_id, m.team2_id, m.winner_team_id, m.match_date, m.created_at,
              substring(m.team1_score FROM '^[[:space:]]*([0-9]+)')::int AS team1_runs,
              substring(m.team2_score FROM '^[[:space:]]*([0-9]+)')::int AS team2_runs
         FROM matches m
        WHERE m.league_id IN (SELECT league_id FROM cards WHERE team_id IS NOT NULL)
          AND ${PLAYED}
     ),
     my_results AS (
       SELECT c.team_id AS my_team, r.id, r.league_id, r.winner_team_id, r.match_date, r.created_at,
              CASE WHEN c.team_id = r.team1_id THEN r.team2_id ELSE r.team1_id END AS opponent,
              CASE WHEN c.team_id = r.team1_id THEN r.team1_runs ELSE r.team2_runs END AS my_runs,
              CASE WHEN c.team_id = r.team1_id THEN r.team2_runs ELSE r.team1_runs END AS their_runs,
              coalesce(r.match_date, r.created_at::date) AS played_on
         FROM cards c
         JOIN results r ON r.league_id = c.league_id AND c.team_id IN (r.team1_id, r.team2_id)
     ),
     -- Every team's row of the points table, in those leagues
     standings AS (
       SELECT t.league_id,
              t.id AS team_id,
              count(*) AS played,
              count(*) FILTER (WHERE r.winner_team_id = t.id) AS won,
              sum(CASE WHEN r.winner_team_id = t.id THEN 2 WHEN r.winner_team_id IS NULL THEN 1 ELSE 0 END) AS points
         FROM teams t
         JOIN results r ON r.league_id = t.league_id AND t.id IN (r.team1_id, r.team2_id)
        GROUP BY t.league_id, t.id
     ),
     owned AS (
       SELECT l.id, l.total_players, l.is_public, l.logo_url, l.id_proof_required,
              l.payment_proof_required, l.certificates_released_at, l.registration_closed,
              l.pick_preference, l.template_id, l.created_at, l.min_squad_size,
              (SELECT count(*) FROM players p WHERE p.league_id = l.id) AS registered
         FROM leagues l
        WHERE l.creator_id = :userId
     )
     SELECT
       -- As a player
       (SELECT count(*) FROM cards)::int AS "cards",
       (SELECT profile_completed::int FROM me) AS "profileCompleted",
       (SELECT (coalesce(id_proof_url, '') <> '')::int FROM me) AS "idProofOnFile",
       (SELECT count(*) FROM cards WHERE photo LIKE 'https://res.cloudinary.com/%')::int AS "uploadedPhotos",
       (SELECT count(*) FROM cards WHERE payment_received)::int AS "feesConfirmed",
       (SELECT count(DISTINCT league_id) FROM cards)::int AS "leaguesJoined",
       (SELECT coalesce(max(n), 0)
          FROM (SELECT count(DISTINCT league_id) AS n
                  FROM cards WHERE creator_id <> :userId GROUP BY creator_id) per_organizer)::int AS "clubLoyalty",
       (SELECT count(DISTINCT c.league_id)
          FROM cards c
         WHERE c.creator_id <> :userId
           AND (SELECT count(*) FROM players o
                 WHERE o.league_id = c.league_id AND o.created_at < c.created_at) < 3)::int AS "earlyBirds",
       (SELECT count(DISTINCT c.league_id)
          FROM cards c
         WHERE c.creator_id = :userId
            OR EXISTS (SELECT 1 FROM league_co_organizers co
                        WHERE co.league_id = c.league_id AND co.user_id = :userId))::int AS "playerManager",
       (SELECT count(*) FROM cards WHERE bought)::int AS "timesBought",
       (SELECT coalesce(max(purse_share), 0) FROM cards WHERE bought)::float8 AS "bestPurseShare",
       (SELECT count(DISTINCT c.league_id)
          FROM cards c
         WHERE c.bought
           AND c.sold_price = (SELECT max(s.sold_price) FROM players s
                                WHERE s.league_id = c.league_id AND s.team_id IS NOT NULL
                                  AND s.sold_price > 0 AND NOT s.is_icon))::int AS "recordBuys",
       (SELECT count(*) FROM cards WHERE bought AND purse_share <= 0.05)::int AS "steals",
       (SELECT count(*) FROM cards WHERE is_icon)::int AS "iconPicks",
       (SELECT count(*) FROM my_results)::int AS "matchesPlayed",
       (SELECT count(*) FROM my_results WHERE winner_team_id = my_team)::int AS "matchWins",
       (SELECT count(DISTINCT s.league_id)
          FROM standings s
         WHERE s.team_id IN (SELECT team_id FROM cards)
           AND s.points = (SELECT max(x.points) FROM standings x WHERE x.league_id = s.league_id)
           AND (SELECT count(*) FROM results r WHERE r.league_id = s.league_id) >= 3)::int AS "tableTops",
       (SELECT count(DISTINCT s.league_id)
          FROM standings s
         WHERE s.team_id IN (SELECT team_id FROM cards)
           AND s.played >= 3 AND s.won = s.played)::int AS "invincibles",
       (SELECT count(DISTINCT league_id) FROM cards WHERE certified)::int AS "certificates",
       (SELECT (coalesce(contact_number, '') <> '')::int FROM me) AS "contactOnFile",
       (SELECT count(DISTINCT creator_id) FROM cards WHERE creator_id <> :userId)::int AS "organizersPlayedFor",
       (SELECT coalesce(max(n), 0)
          FROM (SELECT DISTINCT c.league_id,
                       (SELECT count(*) FROM players p WHERE p.league_id = c.league_id) AS n
                  FROM cards c) joined)::int AS "biggestLeagueJoined",
       (SELECT count(DISTINCT league_id) FROM cards WHERE league_public)::int AS "publicLeaguesJoined",
       (SELECT count(DISTINCT c.league_id)
          FROM cards c
         WHERE c.total_players > 0
           AND 1 + (SELECT count(*) FROM players o
                     WHERE o.league_id = c.league_id
                       AND (o.created_at < c.created_at
                            OR (o.created_at = c.created_at AND o.id < c.id))) = c.total_players)::int AS "lastManIn",
       (SELECT count(*) FROM cards WHERE created_at < :earlyCutoff)::int AS "earlyCards",
       (SELECT coalesce(max(n), 0)
          FROM (SELECT count(DISTINCT c.league_id) AS n
                  FROM cards c
                  JOIN players o ON o.team_id = c.team_id AND o.user_id IS NOT NULL AND o.user_id <> :userId
                 GROUP BY o.user_id) partners)::int AS "partnerLeagues",
       (SELECT count(DISTINCT o.user_id)
          FROM cards c
          JOIN players o ON o.team_id = c.team_id AND o.user_id IS NOT NULL AND o.user_id <> :userId)::int AS "teammates",
       (SELECT count(*) FROM cards WHERE coalesce(payment_proof_url, '') <> '')::int AS "receiptsAttached",

       -- At auction
       (SELECT count(*)
          FROM cards c
         WHERE c.bought
           AND c.sold_price = (SELECT max(s.sold_price) FROM players s
                                WHERE s.team_id = c.team_id AND s.sold_price > 0 AND NOT s.is_icon))::int AS "franchiseBuys",
       (SELECT count(*)
          FROM cards c
         WHERE c.bought
           AND c.sold_price > (SELECT avg(s.sold_price) FROM players s
                                WHERE s.league_id = c.league_id AND s.team_id IS NOT NULL
                                  AND s.sold_price > 0 AND NOT s.is_icon))::int AS "premiumBuys",
       (SELECT count(*) FROM cards WHERE is_unsold)::int AS "unsoldCount",
       (SELECT count(*) FROM cards
         WHERE bought AND bowling_type IN ('Right-Arm Fast', 'Right-Arm Medium', 'Left-Arm Fast', 'Left-Arm Medium'))::int AS "paceBuys",
       (SELECT count(*) FROM cards
         WHERE bought AND bowling_type IN ('Right-Arm Off-Spin', 'Right-Arm Leg-Spin', 'Left-Arm Spin'))::int AS "spinBuys",
       (SELECT count(*) FROM cards WHERE bought AND (is_wicket_keeper OR role = 'Wicket-Keeper Batter'))::int AS "keeperBuys",
       (SELECT count(*) FROM cards WHERE bought AND role = 'Batter')::int AS "batterBuys",
       (SELECT count(*) FROM cards WHERE bought AND role = 'All-Rounder')::int AS "allRounderBuys",
       (SELECT count(*) FROM cards WHERE bought AND role = 'Bowler')::int AS "bowlerBuys",
       (SELECT count(*) FROM cards WHERE bought AND batting_type = 'Left-Hand Bat')::int AS "leftHandBuys",
       (SELECT count(*)
          FROM cards c
         WHERE c.bought AND EXISTS (SELECT 1 FROM auction_live a WHERE a.league_id = c.league_id))::int AS "broadcastBuys",

       -- On the field
       (SELECT coalesce(max(my_runs), 0) FROM my_results)::int AS "bestTeamScore",
       (SELECT count(*) FROM my_results
         WHERE winner_team_id = my_team AND my_runs - their_runs >= 50)::int AS "bigWins",
       (SELECT count(*) FROM my_results
         WHERE winner_team_id IS NULL AND my_runs IS NOT NULL AND my_runs = their_runs)::int AS "ties",
       (SELECT count(DISTINCT s.league_id)
          FROM standings s
         WHERE s.team_id IN (SELECT team_id FROM cards)
           AND (SELECT count(*) FROM results r WHERE r.league_id = s.league_id) >= 3
           AND (SELECT count(*) FROM standings x WHERE x.league_id = s.league_id AND x.points > s.points) = 1
           AND (SELECT count(*) FROM standings x WHERE x.league_id = s.league_id AND x.points = s.points) = 1)::int AS "runnerUps",
       (SELECT count(*) FROM my_results WHERE extract(isodow FROM played_on) IN (6, 7))::int AS "weekendMatches",
       (SELECT count(*) FROM my_results WHERE extract(month FROM played_on) IN (6, 7, 8, 9))::int AS "monsoonMatches",
       (SELECT count(*) FROM my_results WHERE extract(month FROM played_on) IN (11, 12, 1, 2))::int AS "winterMatches",
       (SELECT count(*) FROM my_results WHERE extract(month FROM played_on) IN (3, 4, 5))::int AS "summerMatches",
       (SELECT coalesce(max(n), 0)
          FROM (SELECT count(*) AS n FROM my_results GROUP BY my_team, opponent) rivals)::int AS "rivalMeetings",
       (SELECT coalesce(sum(CASE WHEN winner_team_id = my_team THEN 2 WHEN winner_team_id IS NULL THEN 1 ELSE 0 END), 0)
          FROM my_results)::int AS "teamPoints",

       -- As an organizer
       (SELECT count(*) FROM owned)::int AS "leaguesCreated",
       (SELECT count(*) FROM owned WHERE is_public)::int AS "publicLeagues",
       (SELECT count(*) FROM owned WHERE logo_url <> '')::int AS "leaguesWithLogo",
       (SELECT count(*) FROM owned WHERE id_proof_required OR payment_proof_required)::int AS "proofLeagues",
       (SELECT count(*) FROM owned WHERE total_players > 0 AND registered >= total_players)::int AS "fullHouses",
       (SELECT coalesce(max(registered), 0) FROM owned)::int AS "biggestLeague",
       (SELECT count(*) FROM teams x JOIN owned o ON o.id = x.league_id)::int AS "teamsBuilt",
       (SELECT count(*) FROM team_officials x JOIN owned o ON o.id = x.league_id)::int AS "officialsAdded",
       (SELECT count(*) FROM sponsors x JOIN owned o ON o.id = x.league_id)::int AS "sponsorsAdded",
       (SELECT count(*) FROM league_co_organizers x JOIN owned o ON o.id = x.league_id)::int AS "coOrganizersAdded",
       (SELECT count(*) FROM league_co_organizers WHERE user_id = :userId)::int AS "coOrganizing",
       (SELECT count(*)
          FROM owned o
         WHERE EXISTS (SELECT 1 FROM players p
                        WHERE p.league_id = o.id AND p.team_id IS NOT NULL AND p.sold_price > 0))::int AS "auctionsRun",
       (SELECT count(*)
          FROM players p JOIN owned o ON o.id = p.league_id
         WHERE p.team_id IS NOT NULL AND p.sold_price > 0 AND NOT p.is_icon)::int AS "playersSold",
       (SELECT count(*)
          FROM owned o
         WHERE (SELECT count(*) FROM players p WHERE p.league_id = o.id AND NOT p.is_icon) >= 8
           AND NOT EXISTS (SELECT 1 FROM players p
                            WHERE p.league_id = o.id AND NOT p.is_icon
                              AND NOT (p.team_id IS NOT NULL AND p.sold_price > 0)))::int AS "soldOuts",
       (SELECT count(*)
          FROM players p JOIN owned o ON o.id = p.league_id
         WHERE p.payment_received)::int AS "feesConfirmedForLeagues",
       (SELECT count(*)
          FROM league_ledgers x JOIN owned o ON o.id = x.league_id
         WHERE x.published)::int AS "ledgersPublished",
       (SELECT count(*) FROM matches m JOIN owned o ON o.id = m.league_id WHERE ${PLAYED})::int AS "resultsRecorded",
       (SELECT count(*) FROM owned WHERE certificates_released_at IS NOT NULL)::int AS "certificatesReleased",
       (SELECT count(*) FROM owned WHERE registration_closed)::int AS "closedRegistrations",
       (SELECT count(*) FROM owned WHERE pick_preference IS NOT NULL)::int AS "pickPlans",
       (SELECT count(DISTINCT template_id) FROM owned)::int AS "templatesUsed",
       (SELECT count(*)
          FROM owned o
         WHERE o.total_players > 0
           AND (SELECT count(*) FROM players p
                 WHERE p.league_id = o.id
                   AND p.created_at <= o.created_at + interval '7 days') >= o.total_players)::int AS "rapidFills",
       (SELECT count(*)
          FROM owned o
         WHERE (SELECT count(*) FROM teams t WHERE t.league_id = o.id) >= 2
           AND NOT EXISTS (SELECT 1 FROM teams t
                            WHERE t.league_id = o.id
                              AND (SELECT count(*) FROM players p WHERE p.team_id = t.id) < coalesce(o.min_squad_size, t.max_players)))::int AS "fullStrengths",
       (SELECT count(*) FROM matches m JOIN owned o ON o.id = m.league_id
         WHERE m.match_date IS NOT NULL)::int AS "fixturesScheduled",
       (SELECT count(*)
          FROM owned o
         WHERE (SELECT count(*) FROM matches m WHERE m.league_id = o.id) >= 5
           AND NOT EXISTS (SELECT 1 FROM matches m WHERE m.league_id = o.id AND NOT ${PLAYED}))::int AS "seasonsCompleted",
       (SELECT count(DISTINCT p.user_id) FROM players p JOIN owned o ON o.id = p.league_id
         WHERE p.user_id IS NOT NULL AND p.user_id <> :userId)::int AS "distinctPlayers",
       (SELECT count(*)
          FROM (SELECT p.user_id FROM players p JOIN owned o ON o.id = p.league_id
                 WHERE p.user_id IS NOT NULL AND p.user_id <> :userId
                 GROUP BY p.user_id
                HAVING count(DISTINCT p.league_id) >= 2) regulars)::int AS "returningPlayers",
       (SELECT coalesce(max(n), 0)
          FROM (SELECT count(*) AS n FROM sponsors x JOIN owned o ON o.id = x.league_id
                 GROUP BY x.league_id) per_league)::int AS "maxSponsorsInLeague",
       (SELECT count(*) FROM players p JOIN owned o ON o.id = p.league_id WHERE p.is_icon)::int AS "iconsNamed",
       (SELECT count(*) FROM auction_live a JOIN owned o ON o.id = a.league_id)::int AS "broadcasts",
       (SELECT coalesce(max(n), 0)
          FROM (SELECT count(*) AS n FROM players p JOIN owned o ON o.id = p.league_id
                 WHERE p.team_id IS NOT NULL AND p.sold_price > 0 AND NOT p.is_icon
                 GROUP BY p.league_id) per_auction)::int AS "biggestAuction",
       (SELECT count(*)
          FROM owned o
         WHERE o.registered >= 8
           AND NOT EXISTS (SELECT 1 FROM players p WHERE p.league_id = o.id AND NOT p.payment_received))::int AS "allPaidLeagues",
       (SELECT count(*)
          FROM owned o
         WHERE (SELECT count(*) FROM teams t WHERE t.league_id = o.id) >= 2
           AND NOT EXISTS (SELECT 1 FROM teams t
                            WHERE t.league_id = o.id
                              AND NOT EXISTS (SELECT 1 FROM team_officials x WHERE x.team_id = t.id)))::int AS "staffedLeagues",
       (SELECT coalesce(max(extract(epoch FROM now() - created_at) / 86400), 0) FROM owned)::int AS "leagueAgeDays",

       -- Sequences, measured in rewards.ts
       (SELECT coalesce(string_agg(CASE WHEN picked THEN '1' ELSE '0' END, '' ORDER BY held_at, league_id), '')
          FROM auctions) AS "pickSequence",
       (SELECT coalesce(string_agg(seq, '|'), '')
          FROM (SELECT string_agg(CASE WHEN winner_team_id = my_team THEN '1' ELSE '0' END, ''
                                  ORDER BY match_date NULLS LAST, created_at, id) AS seq
                  FROM my_results
                 GROUP BY my_team) per_team) AS "winSequences",
       (SELECT coalesce(string_agg(DISTINCT to_char(league_created_at, 'YYYY-MM'), ','), '')
          FROM cards) AS "months"`,
    { replacements: { userId, earlyCutoff: EARLY_ADOPTER_CUTOFF }, type: QueryTypes.SELECT }
  );

  const metrics = Object.fromEntries(
    Object.keys(STORED_METRICS).map((key) => [key, Number(row?.[key] ?? 0)])
  ) as unknown as StoredRewardMetrics;
  const list = (key: string, separator: string) => {
    const value = String(row?.[key] ?? '');
    return value ? value.split(separator) : [];
  };
  return {
    metrics,
    pickSequence: String(row?.pickSequence ?? ''),
    winSequences: list('winSequences', '|'),
    months: list('months', ','),
  };
}

/**
 * Award badge tiers, and return the user's whole cabinet.
 *
 * Offers every tier the user qualifies for; `ON CONFLICT DO NOTHING` drops the
 * ones already held without writing anything, so `RETURNING` yields exactly the
 * tiers that are new *as of this statement*. That is the "just unlocked" set —
 * two concurrent check-ins can't both see the same tier as new, so a badge is
 * celebrated once. The second branch adds the rows that already existed; the
 * statement's snapshot can't see the ones it just inserted, so nothing is
 * listed twice.
 */
export async function awardBadges(
  userId: string,
  candidates: { badgeId: string; tier: BadgeTier }[]
): Promise<{ earned: EarnedBadge[]; unlocked: EarnedBadge[] }> {
  type Row = { badge_id: string; tier: number; earned_at: Date; fresh: boolean };
  const rows = candidates.length
    ? await sequelize.query<Row>(
        `WITH awarded AS (
           INSERT INTO user_badges (user_id, badge_id, tier, earned_at)
           SELECT :userId, c.badge_id, c.tier, now()
             FROM unnest(ARRAY[:badgeIds]::varchar[], ARRAY[:tiers]::smallint[]) AS c(badge_id, tier)
           ON CONFLICT (user_id, badge_id, tier) DO NOTHING
           RETURNING badge_id, tier, earned_at
         )
         SELECT badge_id, tier, earned_at, true AS fresh FROM awarded
         UNION ALL
         SELECT badge_id, tier, earned_at, false AS fresh FROM user_badges WHERE user_id = :userId
         ORDER BY earned_at`,
        {
          replacements: {
            userId,
            badgeIds: candidates.map((c) => c.badgeId),
            tiers: candidates.map((c) => c.tier),
          },
          type: QueryTypes.SELECT,
        }
      )
    : await sequelize.query<Row>(
        `SELECT badge_id, tier, earned_at, false AS fresh
           FROM user_badges WHERE user_id = :userId ORDER BY earned_at`,
        { replacements: { userId }, type: QueryTypes.SELECT }
      );

  const earned = rows.map((r) => ({
    badgeId:  r.badge_id,
    tier:     Number(r.tier) as BadgeTier,
    earnedAt: new Date(r.earned_at).toISOString(),
  }));
  return { earned, unlocked: earned.filter((_, i) => rows[i].fresh) };
}

/**
 * Share of all accounts holding each badge tier, keyed `badgeId:tier`.
 *
 * Counts across every user, but returns nothing that identifies one. The
 * GROUP BY is an index-only scan of `user_badges_badge_tier_idx`; even so it
 * grows with the platform, so callers cache it (`rewards.ts`) instead of
 * running it per page view.
 */
export async function getBadgeRarity(): Promise<Record<string, number>> {
  const [holders, accounts] = await Promise.all([
    sequelize.query<{ badge_id: string; tier: number; holders: number }>(
      'SELECT badge_id, tier, count(*)::int AS holders FROM user_badges GROUP BY badge_id, tier',
      { type: QueryTypes.SELECT }
    ),
    UserModel.count(),
  ]);
  if (accounts === 0) return {};
  return Object.fromEntries(
    holders.map((h) => [`${h.badge_id}:${h.tier}`, Number(h.holders) / accounts])
  );
}

// ── Activity log ──────────────────────────────────────────────────────────────
// `user_activity` is append-only: never update or delete a row. Route handlers
// write through `activityLog.ts`, which defers the write and contains its failure.

/**
 * One row per account per day. A repeat visit only moves `last_seen_at`, and at
 * most every few minutes, so scoring a match ball by ball doesn't rewrite the
 * row on every ball.
 */
const MARK_ACTIVE_SQL = `
INSERT INTO user_active_days AS d (user_id, day, first_seen_at, last_seen_at)
VALUES (:userId, (now() AT TIME ZONE :tz)::date, now(), now())
ON CONFLICT (user_id, day) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at
 WHERE d.last_seen_at < EXCLUDED.last_seen_at - interval '5 minutes'`;

/** Counts an account as active today. Safe to call on every request. */
export async function markUserActive(userId: string): Promise<void> {
  await sequelize.query(MARK_ACTIVE_SQL, { replacements: { userId, tz: STREAK_TIME_ZONE } });
}

/**
 * Appends one entry and marks the account active today, in one statement. The
 * league id is looked up rather than inserted as given, so logging a league's own
 * deletion stores its name with no link instead of failing the foreign key.
 */
export async function recordUserActivity(entry: {
  userId: string; action: ActivityAction; leagueId: string | null; leagueName: string | null; subject: string | null;
}): Promise<void> {
  await sequelize.query(
    `WITH entry AS (
       INSERT INTO user_activity (user_id, action, league_id, league_name, subject, created_at)
       VALUES (:userId, :action, (SELECT id FROM leagues WHERE id = :leagueId), :leagueName, :subject, now())
     )${MARK_ACTIVE_SQL}`,
    {
      replacements: {
        ...entry,
        leagueName: entry.leagueName?.slice(0, 255) ?? null,
        subject: entry.subject?.slice(0, 255) ?? null,
        tz: STREAK_TIME_ZONE,
      },
    }
  );
}

// ── Super-admin analytics ─────────────────────────────────────────────────────
// Platform-wide reads for the owner dashboard. Every function here crosses
// league boundaries and returns data (creator emails, private leagues, contact
// numbers) that no organizer-facing endpoint may expose, so all of them are
// gated by `requireAdmin` in their route handlers — nothing below authorizes
// itself.
//
// Nothing here returns a whole table. The overview is aggregates only; the
// league, user and activity lists are filtered, sorted and paginated in SQL,
// and each list's per-row rollups are computed for the rows on that page
// alone. Filters and sorts are whitelisted names mapped to fixed fragments
// below; the search text only ever reaches a query as a bound parameter.

/** A player counts as "sold" only when a team paid for them — icons aren't sales. */
const SOLD_SQL = 'team_id IS NOT NULL AND sold_price > 0';
/** A scorecard counts as live while it is mid-innings and was touched recently. */
const LIVE_SCORECARD_SQL = `phase IN ('live', 'break') AND updated_at >= now() - interval '30 minutes'`;
/** Matches the rule in `calcStandings`: any score or a winner means played. */
const PLAYED_SQL = `(winner_team_id IS NOT NULL OR NULLIF(team1_score, '') IS NOT NULL OR NULLIF(team2_score, '') IS NOT NULL)`;
/** Monday of this week in the streak zone; a streak is alive if counted this week or last. */
const STREAK_ALIVE_SQL = `current_count > 0 AND last_period >= date_trunc('week', now() AT TIME ZONE :tz)::date - 7`;
/** The SQL twin of `toLiveSummary`'s rule, for filtering. `l` is the league. */
const LEAGUE_LIVE_SQL = `(
  EXISTS (SELECT 1 FROM auction_live a2
           WHERE a2.league_id = l.id
             AND a2.updated_at >= now() - interval '${LIVE_AUCTION_TTL_MS / 60000} minutes'
             AND COALESCE(a2.state->>'phase', '') NOT IN ('', 'done', 'lobby'))
  OR EXISTS (SELECT 1 FROM match_scorecards WHERE league_id = l.id AND ${LIVE_SCORECARD_SQL}))`;
/** Newest card, log entry or broadcast in league `l`. */
const LEAGUE_ACTIVITY_SQL = `GREATEST(
  (SELECT MAX(created_at) FROM players WHERE league_id = l.id),
  (SELECT MAX(created_at) FROM auction_changes WHERE league_id = l.id),
  (SELECT updated_at FROM auction_live WHERE league_id = l.id))`;
const TREND_DAYS = 90;
/** The most rows a CSV export may pull in one request. */
export const ADMIN_EXPORT_CAP = 10000;

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

/** YYYY-MM-DD in UTC, so a day bucket means the same thing for every viewer. */
function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const isoOrNull = (v: Date | string | null | undefined): string | null =>
  v ? new Date(v).toISOString() : null;
const num = (v: unknown) => Number(v ?? 0);
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const textOrNull = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

/** `%term%` for ILIKE, with the user's own wildcards escaped. */
function likeParam(q: string): string {
  return `%${q.replace(/[\\%_]/g, '\\$&')}%`;
}

/** One row: how many rows of `from` each named filter matches. */
async function countByFilter<F extends string>(
  from: string, filters: Record<F, string>, replacements: Record<string, unknown> = {}
): Promise<Record<F, number>> {
  const cols = (Object.keys(filters) as F[])
    .map((k) => `COUNT(*) FILTER (WHERE ${filters[k]}) AS "${k}"`)
    .join(',\n       ');
  const [row] = await sequelize.query<Record<string, string>>(`SELECT ${cols} FROM ${from}`, {
    replacements, type: QueryTypes.SELECT,
  });
  return Object.fromEntries((Object.keys(filters) as F[]).map((k) => [k, num(row?.[k])])) as Record<F, number>;
}

// ── Overview ────────────────────────────────────────────────────────────────

/**
 * One row of every platform-wide count plus the overview's three short
 * leaderboards. Each table is scanned once, with `FILTER` carving the
 * variants out of the same pass; the numeric aliases are exactly the keys of
 * `AdminTotals`, which `ADMIN_TOTAL_KEYS` then coerces to numbers.
 */
const ADMIN_TOTALS_SQL = `
SELECT * FROM
  (SELECT COUNT(*)                                                                  AS "leagues",
          COUNT(*) FILTER (WHERE is_public IS TRUE)                                 AS "publicLeagues",
          COUNT(*) FILTER (WHERE registration_closed IS NOT TRUE)                   AS "registrationOpen",
          COUNT(*) FILTER (WHERE certificates_released_at IS NOT NULL)              AS "certificatesReleased",
          COUNT(*) FILTER (WHERE id_proof_required IS TRUE)                         AS "idProofLeagues",
          COUNT(*) FILTER (WHERE payment_proof_required IS TRUE)                    AS "receiptLeagues",
          COUNT(*) FILTER (WHERE base_price IS NOT NULL)                            AS "basePriceLeagues",
          COUNT(*) FILTER (WHERE min_squad_size IS NOT NULL OR max_squad_size IS NOT NULL) AS "squadLimitLeagues",
          COUNT(*) FILTER (WHERE auction_at > now())                                AS "upcomingAuctions",
          COUNT(DISTINCT creator_id)                                                AS "organizers",
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')           AS "leagues7d",
          COUNT(*) FILTER (WHERE created_at >= now() - interval '30 days')          AS "leagues30d"
     FROM leagues) l,
  (SELECT COUNT(*)                                                                  AS "users",
          COUNT(*) FILTER (WHERE profile_completed IS TRUE)                         AS "profilesComplete",
          COUNT(*) FILTER (WHERE COALESCE(id_proof_url, '') <> '')                  AS "idProofsOnFile",
          COUNT(*) FILTER (WHERE COALESCE(contact_number, '') <> '')                AS "phonesOnFile",
          COUNT(*) FILTER (WHERE updated_at >= now() - interval '7 days')           AS "active7d",
          COUNT(*) FILTER (WHERE updated_at >= now() - interval '30 days')          AS "active30d"
     FROM users) u,
  (SELECT COUNT(*)                                                                  AS "players",
          COUNT(*) FILTER (WHERE user_id IS NOT NULL)                               AS "linkedCards",
          COUNT(*) FILTER (WHERE ${SOLD_SQL})                                       AS "playersSold",
          COUNT(*) FILTER (WHERE is_unsold IS TRUE)                                 AS "unsold",
          COUNT(*) FILTER (WHERE is_icon IS TRUE)                                   AS "icons",
          COUNT(*) FILTER (WHERE is_wicket_keeper IS TRUE)                          AS "wicketKeepers",
          COUNT(*) FILTER (WHERE COALESCE(payment_proof_url, '') <> '')             AS "receipts",
          COUNT(*) FILTER (WHERE payment_received IS TRUE)                          AS "feesReceived",
          COUNT(*) FILTER (WHERE stats_matches IS NOT NULL OR stats_runs IS NOT NULL OR stats_wickets IS NOT NULL) AS "cardsWithStats",
          COUNT(*) FILTER (WHERE team_id IS NULL AND is_unsold IS NOT TRUE)         AS "inPool",
          COALESCE(SUM(sold_price) FILTER (WHERE ${SOLD_SQL}), 0)                   AS "auctionValue",
          COALESCE(MAX(sold_price) FILTER (WHERE ${SOLD_SQL}), 0)                   AS "topSale",
          COUNT(DISTINCT league_id) FILTER (WHERE ${SOLD_SQL})                      AS "auctionsRun",
          COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')           AS "players7d",
          COUNT(*) FILTER (WHERE created_at >= now() - interval '30 days')          AS "players30d"
     FROM players) p,
  (SELECT COUNT(*) AS "teams", COALESCE(SUM(budget), 0) AS "totalPurse" FROM teams) t,
  -- Purse use only means something where an auction actually ran; most
  -- leagues keep a default purse they never spend.
  (SELECT COALESCE(SUM(budget), 0) AS "auctionedPurse" FROM teams
    WHERE league_id IN (SELECT league_id FROM players WHERE ${SOLD_SQL})) ap,
  (SELECT COUNT(*)                                                                  AS "matches",
          COUNT(*) FILTER (WHERE ${PLAYED_SQL})                                     AS "matchesPlayed",
          COUNT(*) FILTER (WHERE NOT ${PLAYED_SQL} AND match_date >= CURRENT_DATE)  AS "matchesUpcoming",
          COUNT(*) FILTER (WHERE stage IS NOT NULL)                                 AS "knockouts"
     FROM matches) m,
  (SELECT COUNT(*)                                                                  AS "scorecards",
          COUNT(*) FILTER (WHERE ${LIVE_SCORECARD_SQL})                             AS "scorecardsLive",
          COUNT(*) FILTER (WHERE phase = 'completed')                               AS "scorecardsCompleted"
     FROM match_scorecards) sc,
  (SELECT (SELECT COUNT(*) FROM sponsors)                                           AS "sponsors",
          (SELECT COUNT(*) FROM team_officials)                                     AS "officials",
          (SELECT COUNT(*) FROM league_co_organizers)                               AS "coOrganizers",
          (SELECT COUNT(*) FROM league_ledgers)                                     AS "ledgers",
          (SELECT COUNT(*) FROM league_ledgers WHERE published IS TRUE)             AS "ledgersPublished") x,
  (SELECT COUNT(*)                                                                  AS "changes",
          COUNT(*) FILTER (WHERE action = 'sold' AND created_at >= now() - interval '7 days')  AS "sales7d",
          COUNT(*) FILTER (WHERE action = 'sold' AND created_at >= now() - interval '30 days') AS "sales30d"
     FROM auction_changes) ac,
  (SELECT COUNT(*) AS "badgeTiers", COUNT(DISTINCT user_id) AS "badgeHolders" FROM user_badges) b,
  (SELECT COUNT(*) FILTER (WHERE ${STREAK_ALIVE_SQL})                              AS "activeStreaks",
          COALESCE(MAX(longest_count), 0)                                           AS "longestStreak"
     FROM user_streaks) st,
  (SELECT COALESCE(json_agg(json_build_object(
            'id', l.id, 'name', l.name, 'state', al.state, 'updatedAt', al.updated_at,
            'liveMatches', (SELECT COUNT(*) FROM match_scorecards WHERE league_id = l.id AND ${LIVE_SCORECARD_SQL})
          )), '[]') AS "liveRows"
     FROM leagues l LEFT JOIN auction_live al ON al.league_id = l.id
    WHERE ${LEAGUE_LIVE_SQL}) lv,
  (SELECT COALESCE(json_agg(r ORDER BY r."auctionValue" DESC), '[]') AS "topLeagues" FROM (
     SELECT l.id, l.name, l.logo_url AS "logoUrl", COUNT(*) AS "soldCount", SUM(p.sold_price) AS "auctionValue",
            (SELECT COALESCE(SUM(budget), 0) FROM teams WHERE league_id = l.id) AS "totalPurse",
            (SELECT COUNT(*) FROM teams WHERE league_id = l.id)                AS "teamCount"
       FROM players p JOIN leagues l ON l.id = p.league_id
      WHERE p.team_id IS NOT NULL AND p.sold_price > 0
      GROUP BY l.id ORDER BY 5 DESC, l.id LIMIT 6) r) tl,
  (SELECT COALESCE(json_agg(r ORDER BY r."leaguesCreated" DESC), '[]') AS "topOrganizers" FROM (
     SELECT u.id, u.name, u.email, u.photo, COUNT(*) AS "leaguesCreated"
       FROM leagues l JOIN users u ON u.id = l.creator_id
      GROUP BY u.id ORDER BY 5 DESC, u.id LIMIT 6) r) tor`;

/** Day buckets for the growth charts and every distribution, in one round trip. */
const ADMIN_BREAKDOWN_SQL = `
SELECT 'trend' AS g, 'leagues' AS k, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS v, COUNT(*) AS n
  FROM leagues WHERE created_at >= :since GROUP BY 3
UNION ALL SELECT 'trend', 'players', to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'), COUNT(*)
  FROM players WHERE created_at >= :since GROUP BY 3
UNION ALL SELECT 'trend', 'sales', to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'), COUNT(*)
  FROM auction_changes WHERE action = 'sold' AND created_at >= :since GROUP BY 3
UNION ALL SELECT 'split', 'role', COALESCE(NULLIF(role, ''), 'Not set'), COUNT(*) FROM players GROUP BY 3
UNION ALL SELECT 'split', 'batting', COALESCE(NULLIF(batting_type, ''), 'Not set'), COUNT(*) FROM players GROUP BY 3
UNION ALL SELECT 'split', 'bowling', COALESCE(NULLIF(bowling_type, ''), 'Not set'), COUNT(*) FROM players GROUP BY 3
UNION ALL SELECT 'split', 'ball', COALESCE(NULLIF(ball_type, ''), 'Not set'), COUNT(*) FROM leagues GROUP BY 3
UNION ALL SELECT 'split', 'template', COALESCE(NULLIF(template_id, ''), 'classic-green'), COUNT(*) FROM leagues GROUP BY 3
UNION ALL SELECT 'split', 'source', source, COUNT(*) FROM auction_changes GROUP BY 3
UNION ALL SELECT 'split', 'idProof', COALESCE(NULLIF(id_proof_type, ''), 'Other'), COUNT(*) FROM users
           WHERE COALESCE(id_proof_url, '') <> '' GROUP BY 3
UNION ALL SELECT 'split', 'badge', badge_id, COUNT(DISTINCT user_id) FROM user_badges GROUP BY 3`;

/** Totals, 90-day growth, every distribution, the live strip and the leaderboards. */
export async function getAdminOverview(): Promise<AdminOverview> {
  type Breakdown = { g: 'trend' | 'split'; k: string; v: string; n: string };
  type LiveRow = { id: string; name: string; state: unknown; updatedAt: string | null; liveMatches: number };

  // Three statements, so the overview fits in one wave of a three-connection pool.
  const [totalRows, breakdown, topBids] = await Promise.all([
    sequelize.query<Record<string, unknown>>(ADMIN_TOTALS_SQL, {
      replacements: { tz: STREAK_TIME_ZONE }, type: QueryTypes.SELECT,
    }),
    sequelize.query<Breakdown>(ADMIN_BREAKDOWN_SQL, {
      replacements: { since: daysAgo(TREND_DAYS) }, type: QueryTypes.SELECT,
    }),
    getTopBids(10),
  ]);

  // COUNT and SUM arrive from pg as strings (BIGINT / NUMERIC)
  const row = totalRows[0] ?? {};
  const totals = Object.fromEntries(ADMIN_TOTAL_KEYS.map((k) => [k, num(row[k])])) as AdminTotals;

  // Emit the empty days too, so the charts have no gaps.
  const byDay = new Map<string, AdminTrendPoint>();
  const trend: AdminTrendPoint[] = [];
  for (let i = TREND_DAYS - 1; i >= 0; i--) {
    const point = { date: dayKey(daysAgo(i)), leagues: 0, players: 0, sales: 0 };
    byDay.set(point.date, point);
    trend.push(point);
  }

  // Badge and template ids are persisted keys; show their display names.
  const label = (k: AdminSplitKey, v: string) =>
    k === 'badge' ? (BADGES.find((def) => def.id === v)?.name ?? v)
    : k === 'template' ? (CARD_TEMPLATES.find((t) => t.id === v)?.name ?? v)
    : v;
  const splits = {
    role: [], batting: [], bowling: [], ball: [], template: [], source: [], idProof: [], badge: [],
  } as AdminOverview['splits'];

  for (const b of breakdown) {
    if (b.g === 'trend') {
      const point = byDay.get(b.v);
      if (point) point[b.k as 'leagues' | 'players' | 'sales'] = num(b.n);
    } else {
      const key = b.k as AdminSplitKey;
      splits[key]?.push({ label: label(key, b.v), count: num(b.n) });
    }
  }
  for (const list of Object.values(splits)) list.sort((a, b) => b.count - a.count);

  return {
    totals,
    trend,
    splits,
    topBids,
    live: ((row.liveRows ?? []) as LiveRow[]).map((r) => ({
      id: r.id, name: r.name, live: toLiveSummary(r.state, r.updatedAt), liveMatches: num(r.liveMatches),
    })),
    topLeagues: ((row.topLeagues ?? []) as Record<string, unknown>[]).map((r) => ({
      id: r.id as string, name: r.name as string, logoUrl: (r.logoUrl as string) ?? '',
      soldCount: num(r.soldCount), auctionValue: num(r.auctionValue),
      totalPurse: num(r.totalPurse), teamCount: num(r.teamCount),
    })),
    topOrganizers: ((row.topOrganizers ?? []) as Record<string, unknown>[]).map((r) => ({
      id: r.id as string, name: (r.name as string) ?? '', email: (r.email as string) ?? '',
      photo: (r.photo as string) ?? '', leaguesCreated: num(r.leaguesCreated),
    })),
    generatedAt: new Date().toISOString(),
  };
}

// ── Leagues ─────────────────────────────────────────────────────────────────

const LEAGUE_FILTER_SQL: Record<AdminLeagueFilter, string> = {
  all:       'TRUE',
  live:      LEAGUE_LIVE_SQL,
  public:    'l.is_public IS TRUE',
  private:   'l.is_public IS NOT TRUE',
  open:      'l.registration_closed IS NOT TRUE',
  auctioned: `EXISTS (SELECT 1 FROM players WHERE league_id = l.id AND ${SOLD_SQL})`,
  matches:   'EXISTS (SELECT 1 FROM matches WHERE league_id = l.id)',
  empty:     'NOT EXISTS (SELECT 1 FROM players WHERE league_id = l.id)',
};

const LEAGUE_SORT_SQL: Record<AdminLeagueSort, string> = {
  newest:   'l.created_at DESC',
  activity: `${LEAGUE_ACTIVITY_SQL} DESC NULLS LAST`,
  cards:    '(SELECT COUNT(*) FROM players WHERE league_id = l.id) DESC',
  value:    `(SELECT COALESCE(SUM(sold_price), 0) FROM players WHERE league_id = l.id AND ${SOLD_SQL}) DESC`,
  name:     'lower(l.name) ASC',
};

const LEAGUE_SEARCH_SQL = `(l.name ILIKE :q OR l.conducted_by ILIKE :q OR u.email ILIKE :q OR u.name ILIKE :q
  OR l.slug ILIKE :q OR l.short_name ILIKE :q OR l.join_code ILIKE :q OR l.venue ILIKE :q)`;

/**
 * One page of leagues with their configuration and rollups. The `page` CTE
 * picks the ids (and the filtered total, via a window count) before any
 * aggregate runs; every rollup below is grouped over that page's ids only.
 */
function leaguePageSql(filter: AdminLeagueFilter, sort: AdminLeagueSort, search: boolean): string {
  const inPage = 'league_id IN (SELECT id FROM page)';
  return `
WITH page AS (
  SELECT l.id,
         ROW_NUMBER() OVER (ORDER BY ${LEAGUE_SORT_SQL[sort]}, l.id) AS pos,
         COUNT(*) OVER () AS total
    FROM leagues l LEFT JOIN users u ON u.id = l.creator_id
   WHERE ${LEAGUE_FILTER_SQL[filter]}${search ? ` AND ${LEAGUE_SEARCH_SQL}` : ''}
   ORDER BY pos
   LIMIT :limit OFFSET :offset),
p AS (
  SELECT league_id,
         COUNT(*)                                                       AS player_count,
         COUNT(*) FILTER (WHERE ${SOLD_SQL})                            AS sold_count,
         COALESCE(SUM(sold_price) FILTER (WHERE ${SOLD_SQL}), 0)        AS auction_value,
         COALESCE(MAX(sold_price) FILTER (WHERE ${SOLD_SQL}), 0)        AS top_sale,
         COUNT(*) FILTER (WHERE is_unsold IS TRUE)                      AS unsold_count,
         COUNT(*) FILTER (WHERE is_icon IS TRUE)                        AS icon_count,
         COUNT(*) FILTER (WHERE user_id IS NOT NULL)                    AS linked_count,
         COUNT(*) FILTER (WHERE COALESCE(payment_proof_url, '') <> '')  AS receipt_count,
         COUNT(*) FILTER (WHERE payment_received IS TRUE)               AS paid_count
    FROM players WHERE ${inPage} GROUP BY league_id),
t  AS (SELECT league_id, COUNT(*) AS team_count, COALESCE(SUM(budget), 0) AS total_purse FROM teams WHERE ${inPage} GROUP BY league_id),
m  AS (SELECT league_id, COUNT(*) AS match_count,
              COUNT(*) FILTER (WHERE ${PLAYED_SQL}) AS matches_played,
              COUNT(*) FILTER (WHERE stage IS NOT NULL) AS knockout_count
         FROM matches WHERE ${inPage} GROUP BY league_id),
sc AS (SELECT league_id, COUNT(*) AS scorecard_count,
              COUNT(*) FILTER (WHERE ${LIVE_SCORECARD_SQL}) AS live_matches
         FROM match_scorecards WHERE ${inPage} GROUP BY league_id),
sp AS (SELECT league_id, COUNT(*) AS n FROM sponsors WHERE ${inPage} GROUP BY league_id),
o  AS (SELECT league_id, COUNT(*) AS n FROM team_officials WHERE ${inPage} GROUP BY league_id),
co AS (SELECT league_id, COUNT(*) AS n FROM league_co_organizers WHERE ${inPage} GROUP BY league_id),
ac AS (SELECT league_id, COUNT(*) AS n FROM auction_changes WHERE ${inPage} GROUP BY league_id)
SELECT page.total,
       l.id, l.name, l.conducted_by, l.logo_url, l.creator_id, l.total_players, l.is_public,
       l.registration_closed, l.certificates_released_at, l.created_at, l.slug, l.short_name,
       l.season, l.venue, l.template_id, l.join_code, l.start_date::text AS start_date,
       l.end_date::text AS end_date, l.auction_at, l.overs, l.ball_type, l.base_price,
       l.min_squad_size, l.max_squad_size, l.id_proof_required, l.payment_proof_required,
       l.roster_visible_to_players, l.players_can_delete_cards,
       u.email AS creator_email, u.name AS creator_name,
       p.player_count, p.sold_count, p.auction_value, p.top_sale, p.unsold_count, p.icon_count,
       p.linked_count, p.receipt_count, p.paid_count,
       t.team_count, t.total_purse,
       m.match_count, m.matches_played, m.knockout_count,
       sc.scorecard_count, sc.live_matches,
       sp.n AS sponsor_count, o.n AS official_count, co.n AS co_organizer_count, ac.n AS change_count,
       lg.published AS ledger_published, (lg.league_id IS NOT NULL) AS has_ledger,
       al.state AS live_state, al.updated_at AS live_updated_at,
       ${LEAGUE_ACTIVITY_SQL} AS last_activity_at
  FROM page
  JOIN leagues l               ON l.id = page.id
  LEFT JOIN users u            ON u.id = l.creator_id
  LEFT JOIN p                  ON p.league_id = l.id
  LEFT JOIN t                  ON t.league_id = l.id
  LEFT JOIN m                  ON m.league_id = l.id
  LEFT JOIN sc                 ON sc.league_id = l.id
  LEFT JOIN sp                 ON sp.league_id = l.id
  LEFT JOIN o                  ON o.league_id = l.id
  LEFT JOIN co                 ON co.league_id = l.id
  LEFT JOIN ac                 ON ac.league_id = l.id
  LEFT JOIN league_ledgers lg  ON lg.league_id = l.id
  LEFT JOIN auction_live al    ON al.league_id = l.id
 ORDER BY page.pos`;
}

function toAdminLeagueRow(r: Record<string, unknown>): AdminLeagueRow {
  return {
    id:           r.id as string,
    name:         r.name as string,
    conductedBy:  (r.conducted_by as string) ?? '',
    logoUrl:      (r.logo_url as string) ?? '',
    creatorId:    r.creator_id as string,
    creatorEmail: (r.creator_email as string) ?? '—',
    creatorName:  textOrNull(r.creator_name) ?? (r.creator_email as string) ?? '—',
    totalPlayers: num(r.total_players),
    playerCount:  num(r.player_count),
    teamCount:    num(r.team_count),
    soldCount:    num(r.sold_count),
    auctionValue: num(r.auction_value),
    isPublic:     r.is_public === true,
    registrationClosed: r.registration_closed === true,
    certificatesReleasedAt: isoOrNull(r.certificates_released_at as string | null),
    hasLiveAuction: r.live_updated_at !== null && r.live_updated_at !== undefined,
    live:         toLiveSummary(r.live_state, r.live_updated_at as string | null),
    createdAt:    isoOrNull(r.created_at as string | null) ?? new Date().toISOString(),

    slug:         (r.slug as string) ?? '',
    shortName:    textOrNull(r.short_name),
    season:       textOrNull(r.season),
    venue:        textOrNull(r.venue),
    templateId:   (r.template_id as string) || 'classic-green',
    joinCode:     textOrNull(r.join_code),
    startDate:    textOrNull(r.start_date),
    endDate:      textOrNull(r.end_date),
    auctionAt:    isoOrNull(r.auction_at as string | null),
    overs:        numOrNull(r.overs),
    ballType:     textOrNull(r.ball_type),
    basePrice:    numOrNull(r.base_price),
    minSquadSize: numOrNull(r.min_squad_size),
    maxSquadSize: numOrNull(r.max_squad_size),
    idProofRequired:        r.id_proof_required === true,
    paymentProofRequired:   r.payment_proof_required === true,
    rosterVisibleToPlayers: r.roster_visible_to_players === true,
    playersCanDeleteCards:  r.players_can_delete_cards === true,

    unsoldCount:      num(r.unsold_count),
    iconCount:        num(r.icon_count),
    linkedCount:      num(r.linked_count),
    receiptCount:     num(r.receipt_count),
    paidCount:        num(r.paid_count),
    totalPurse:       num(r.total_purse),
    topSale:          num(r.top_sale),
    matchCount:       num(r.match_count),
    matchesPlayed:    num(r.matches_played),
    knockoutCount:    num(r.knockout_count),
    scorecardCount:   num(r.scorecard_count),
    liveMatches:      num(r.live_matches),
    sponsorCount:     num(r.sponsor_count),
    officialCount:    num(r.official_count),
    coOrganizerCount: num(r.co_organizer_count),
    ledger:           r.has_ledger ? (r.ledger_published === true ? 'published' : 'draft') : 'none',
    changeCount:      num(r.change_count),
    lastActivityAt:   isoOrNull(r.last_activity_at as string | null),
  };
}

/**
 * Runs a page query and the filter-chip counts side by side. A page past the
 * end returns no rows and so no window total; that rare case costs one extra
 * count so the client can step back.
 */
async function runAdminPage<T, F extends string>(opts: {
  sql: string; countSql: string; filters: Record<F, string>; countFrom: string;
  query: AdminListQuery<F, string>; replacements?: Record<string, unknown>; map: (r: Record<string, unknown>) => T;
}): Promise<AdminPage<T, F>> {
  const { query } = opts;
  const replacements = {
    ...opts.replacements,
    q: likeParam(query.q),
    limit: query.size,
    offset: (query.page - 1) * query.size,
  };
  const [rows, counts] = await Promise.all([
    sequelize.query<Record<string, unknown>>(opts.sql, { replacements, type: QueryTypes.SELECT }),
    countByFilter(opts.countFrom, opts.filters, opts.replacements),
  ]);
  let total = rows.length ? num(rows[0].total) : 0;
  if (!rows.length && query.page > 1) {
    const [c] = await sequelize.query<{ n: string }>(opts.countSql, { replacements, type: QueryTypes.SELECT });
    total = num(c?.n);
  }
  return { rows: rows.map(opts.map), total, page: query.page, size: query.size, counts };
}

export async function getAdminLeagues(
  query: AdminListQuery<AdminLeagueFilter, AdminLeagueSort>
): Promise<AdminPage<AdminLeagueRow, AdminLeagueFilter>> {
  const search = query.q.length > 0;
  return runAdminPage({
    sql: leaguePageSql(query.filter, query.sort, search),
    countSql: `SELECT COUNT(*) AS n FROM leagues l LEFT JOIN users u ON u.id = l.creator_id
                WHERE ${LEAGUE_FILTER_SQL[query.filter]}${search ? ` AND ${LEAGUE_SEARCH_SQL}` : ''}`,
    filters: LEAGUE_FILTER_SQL,
    countFrom: 'leagues l',
    query,
    map: toAdminLeagueRow,
  });
}

// ── Users ───────────────────────────────────────────────────────────────────

const USER_FILTER_SQL: Record<AdminUserFilter, string> = {
  all:        'TRUE',
  organizers: 'EXISTS (SELECT 1 FROM leagues WHERE creator_id = u.id)',
  co:         'EXISTS (SELECT 1 FROM league_co_organizers WHERE user_id = u.id)',
  players:    'EXISTS (SELECT 1 FROM players WHERE user_id = u.id)',
  sold:       `EXISTS (SELECT 1 FROM players WHERE user_id = u.id AND ${SOLD_SQL})`,
  idProof:    `COALESCE(u.id_proof_url, '') <> ''`,
  incomplete: 'u.profile_completed IS NOT TRUE',
  streak:     `EXISTS (SELECT 1 FROM user_streaks WHERE user_id = u.id AND ${STREAK_ALIVE_SQL})`,
};

const USER_SORT_SQL: Record<AdminUserSort, string> = {
  recent:  'u.updated_at DESC NULLS LAST',
  cards:   '(SELECT COUNT(*) FROM players WHERE user_id = u.id) DESC',
  earned:  `(SELECT COALESCE(SUM(sold_price), 0) FROM players WHERE user_id = u.id AND ${SOLD_SQL}) DESC`,
  leagues: '(SELECT COUNT(*) FROM leagues WHERE creator_id = u.id) DESC',
  badges:  '(SELECT COUNT(*) FROM user_badges WHERE user_id = u.id) DESC',
  name:    `lower(COALESCE(NULLIF(u.name, ''), u.email)) ASC`,
};

const USER_SEARCH_SQL = '(u.name ILIKE :q OR u.email ILIKE :q OR u.contact_number ILIKE :q OR u.role ILIKE :q)';

function userPageSql(filter: AdminUserFilter, sort: AdminUserSort, search: boolean): string {
  const inPage = 'user_id IN (SELECT id FROM page)';
  return `
WITH page AS (
  SELECT u.id,
         ROW_NUMBER() OVER (ORDER BY ${USER_SORT_SQL[sort]}, u.id) AS pos,
         COUNT(*) OVER () AS total
    FROM users u
   WHERE ${USER_FILTER_SQL[filter]}${search ? ` AND ${USER_SEARCH_SQL}` : ''}
   ORDER BY pos
   LIMIT :limit OFFSET :offset),
lc AS (SELECT creator_id, COUNT(*) AS n FROM leagues WHERE creator_id IN (SELECT id FROM page) GROUP BY creator_id),
pc AS (
  SELECT user_id,
         COUNT(*)                                                 AS cards,
         COUNT(DISTINCT league_id)                                AS leagues_joined,
         COUNT(*) FILTER (WHERE ${SOLD_SQL})                      AS times_sold,
         COALESCE(SUM(sold_price) FILTER (WHERE ${SOLD_SQL}), 0)  AS total_earned,
         COALESCE(MAX(sold_price) FILTER (WHERE ${SOLD_SQL}), 0)  AS best_price
    FROM players WHERE ${inPage} GROUP BY user_id),
co AS (SELECT user_id, COUNT(*) AS n FROM league_co_organizers WHERE ${inPage} GROUP BY user_id),
b  AS (SELECT user_id, COUNT(*) AS tiers, COUNT(DISTINCT badge_id) AS badges FROM user_badges WHERE ${inPage} GROUP BY user_id),
st AS (
  SELECT user_id,
         MAX(CASE WHEN ${STREAK_ALIVE_SQL} THEN current_count ELSE 0 END) AS current_streak,
         MAX(longest_count) AS longest_streak
    FROM user_streaks WHERE ${inPage} GROUP BY user_id)
SELECT page.total,
       u.id, u.email, u.name, u.photo, u.role, u.batting_type, u.bowling_type, u.is_wicket_keeper,
       u.contact_number, u.profile_completed, u.updated_at,
       CASE WHEN COALESCE(u.id_proof_url, '') <> '' THEN COALESCE(NULLIF(u.id_proof_type, ''), 'Other') END AS id_proof_type,
       lc.n AS leagues_created, pc.cards, pc.leagues_joined, pc.times_sold, pc.total_earned, pc.best_price,
       co.n AS co_organizing, b.tiers AS badge_tiers, b.badges, st.current_streak, st.longest_streak
  FROM page
  JOIN users u ON u.id = page.id
  LEFT JOIN lc ON lc.creator_id = u.id
  LEFT JOIN pc ON pc.user_id = u.id
  LEFT JOIN co ON co.user_id = u.id
  LEFT JOIN b  ON b.user_id = u.id
  LEFT JOIN st ON st.user_id = u.id
 ORDER BY page.pos`;
}

function toAdminUserRow(u: Record<string, unknown>): AdminUserRow {
  return {
    id:               u.id as string,
    email:            (u.email as string) ?? '',
    name:             (u.name as string) ?? '',
    photo:            (u.photo as string) ?? '',
    leaguesCreated:   num(u.leagues_created),
    playerCards:      num(u.cards),
    profileCompleted: u.profile_completed === true,
    updatedAt:        isoOrNull(u.updated_at as string | null),
    role:             (u.role as string) ?? '',
    battingType:      (u.batting_type as string) ?? '',
    bowlingType:      (u.bowling_type as string) ?? '',
    isWicketKeeper:   u.is_wicket_keeper === true,
    contactNumber:    (u.contact_number as string) || null,
    idProofType:      (u.id_proof_type as string) ?? null,
    leaguesJoined:    num(u.leagues_joined),
    coOrganizing:     num(u.co_organizing),
    timesSold:        num(u.times_sold),
    totalEarned:      num(u.total_earned),
    bestPrice:        num(u.best_price),
    badges:           num(u.badges),
    badgeTiers:       num(u.badge_tiers),
    currentStreak:    num(u.current_streak),
    longestStreak:    num(u.longest_streak),
  };
}

export async function getAdminUsers(
  query: AdminListQuery<AdminUserFilter, AdminUserSort>
): Promise<AdminPage<AdminUserRow, AdminUserFilter>> {
  const search = query.q.length > 0;
  return runAdminPage({
    sql: userPageSql(query.filter, query.sort, search),
    countSql: `SELECT COUNT(*) AS n FROM users u
                WHERE ${USER_FILTER_SQL[query.filter]}${search ? ` AND ${USER_SEARCH_SQL}` : ''}`,
    filters: USER_FILTER_SQL,
    countFrom: 'users u',
    query,
    replacements: { tz: STREAK_TIME_ZONE },
    map: toAdminUserRow,
  });
}

// ── Activity (the auction log, platform-wide) ───────────────────────────────

const ACTIVITY_FILTER_SQL: Record<AdminActivityFilter, string> = {
  all:         'TRUE',
  sales:       `c.action = 'sold'`,
  unsold:      `c.action = 'unsold'`,
  corrections: `(c.source = 'correction' OR c.action IN ('price', 'moved', 'removed', 'cleared'))`,
  resets:      `c.action = 'reset'`,
};

const ACTIVITY_SEARCH_SQL = `(c.player_name ILIKE :q OR l.name ILIKE :q OR c.actor_name ILIKE :q
  OR c.from_team_name ILIKE :q OR c.to_team_name ILIKE :q)`;

export async function getAdminActivity(
  query: AdminListQuery<AdminActivityFilter, AdminActivitySort>
): Promise<AdminPage<AdminActivityRow, AdminActivityFilter>> {
  const where = `${ACTIVITY_FILTER_SQL[query.filter]}${query.q ? ` AND ${ACTIVITY_SEARCH_SQL}` : ''}`;
  return runAdminPage({
    sql: `
SELECT COUNT(*) OVER () AS total,
       c.id, c.league_id, COALESCE(l.name, 'Deleted league') AS league_name, c.action, c.source,
       c.player_id, c.player_name, c.from_team_name, c.to_team_name, c.from_price, c.to_price,
       c.actor_id, c.actor_name, c.created_at
  FROM auction_changes c
  LEFT JOIN leagues l ON l.id = c.league_id
 WHERE ${where}
 ORDER BY c.created_at DESC, c.id
 LIMIT :limit OFFSET :offset`,
    countSql: `SELECT COUNT(*) AS n FROM auction_changes c LEFT JOIN leagues l ON l.id = c.league_id WHERE ${where}`,
    filters: ACTIVITY_FILTER_SQL,
    countFrom: 'auction_changes c',
    query,
    map: (r) => ({
      id:           r.id as string,
      leagueId:     r.league_id as string,
      leagueName:   r.league_name as string,
      action:       r.action as AuctionChange['action'],
      source:       r.source as AuctionChange['source'],
      playerId:     (r.player_id as string) ?? null,
      playerName:   (r.player_name as string) ?? '',
      fromTeamName: (r.from_team_name as string) ?? null,
      toTeamName:   (r.to_team_name as string) ?? null,
      fromPrice:    numOrNull(r.from_price),
      toPrice:      numOrNull(r.to_price),
      actorId:      (r.actor_id as string) ?? null,
      actorName:    (r.actor_name as string) ?? '',
      createdAt:    isoOrNull(r.created_at as string | null) ?? new Date().toISOString(),
    }),
  });
}

// ── User activity & active users ────────────────────────────────────────────

const USER_ACTIVITY_FILTER_SQL: Record<AdminUserActivityFilter, string> = {
  all:     'TRUE',
  account: `a.action LIKE 'account.%'`,
  league:  `a.action LIKE 'league.%'`,
  player:  `a.action LIKE 'player.%'`,
  auction: `a.action LIKE 'auction.%'`,
  match:   `a.action LIKE 'match.%'`,
};

const USER_ACTIVITY_SEARCH_SQL = '(u.name ILIKE :q OR u.email ILIKE :q OR a.league_name ILIKE :q OR a.subject ILIKE :q)';

export async function getAdminUserActivity(
  query: AdminListQuery<AdminUserActivityFilter, AdminUserActivitySort>
): Promise<AdminPage<AdminUserActivityRow, AdminUserActivityFilter>> {
  const where = `${USER_ACTIVITY_FILTER_SQL[query.filter]}${query.q ? ` AND ${USER_ACTIVITY_SEARCH_SQL}` : ''}`;
  return runAdminPage({
    sql: `
SELECT COUNT(*) OVER () AS total,
       a.id, a.user_id, u.name AS user_name, u.email AS user_email, u.photo AS user_photo,
       a.action, a.league_id, a.league_name, a.subject, a.created_at
  FROM user_activity a
  JOIN users u ON u.id = a.user_id
 WHERE ${where}
 ORDER BY a.id DESC
 LIMIT :limit OFFSET :offset`,
    countSql: `SELECT COUNT(*) AS n FROM user_activity a JOIN users u ON u.id = a.user_id WHERE ${where}`,
    filters: USER_ACTIVITY_FILTER_SQL,
    countFrom: 'user_activity a',
    query,
    map: (r) => ({
      id:         String(r.id),
      userId:     r.user_id as string,
      userName:   (r.user_name as string) ?? '',
      userEmail:  (r.user_email as string) ?? '',
      userPhoto:  (r.user_photo as string) ?? '',
      action:     r.action as string,
      leagueId:   (r.league_id as string) ?? null,
      leagueName: (r.league_name as string) ?? null,
      subject:    (r.subject as string) ?? null,
      createdAt:  new Date(r.created_at as string).toISOString(),
    }),
  });
}

/**
 * DAU, WAU and MAU for each of the last 90 days. The windows roll: a day's WAU is
 * everyone seen in the 7 days ending on it, its MAU the 30 — not calendar weeks
 * or months, which would drop to near zero every Monday and every 1st.
 */
export async function getAdminEngagement(): Promise<AdminEngagement> {
  const [rows, first] = await Promise.all([
    sequelize.query<Record<keyof AdminEngagementPoint, string>>(
      `WITH points AS (
         SELECT (now() AT TIME ZONE :tz)::date - back AS day
           FROM generate_series(0, ${TREND_DAYS - 1}) AS back
       )
       SELECT to_char(p.day, 'YYYY-MM-DD')                              AS "date",
              COUNT(a.user_id) FILTER (WHERE a.day = p.day)              AS "dau",
              COUNT(DISTINCT a.user_id) FILTER (WHERE a.day > p.day - 7) AS "wau",
              COUNT(DISTINCT a.user_id)                                  AS "mau"
         FROM points p
         LEFT JOIN user_active_days a ON a.day > p.day - 30 AND a.day <= p.day
        GROUP BY p.day
        ORDER BY p.day`,
      { replacements: { tz: STREAK_TIME_ZONE }, type: QueryTypes.SELECT }
    ),
    sequelize.query<{ day: string | null }>(
      `SELECT to_char(MIN(day), 'YYYY-MM-DD') AS day FROM user_active_days`,
      { type: QueryTypes.SELECT }
    ),
  ]);
  return {
    trackedSince: first[0]?.day ?? null,
    trend: rows.map((r) => ({ date: r.date, dau: num(r.dau), wau: num(r.wau), mau: num(r.mau) })),
  };
}

// ── Chat ────────────────────────────────────────────────────────────────────
// Every function takes the viewer and enforces membership itself, so a route
// can't forget to: a conversation the viewer isn't in reads as missing. The
// platform (the owner console) is a member of its own two threads with each
// user only, support and updates — it can never read a direct or group chat
// between users.

export type ChatViewer = { kind: 'user'; userId: string } | { kind: 'platform' };

/** The kinds the platform is a member of, and the name it goes by in each. */
const PLATFORM_NAMES = { support: 'Pickbid Support', updates: 'Pickbid' } as const;
type PlatformKind = keyof typeof PLATFORM_NAMES;
const PLATFORM_KINDS_SQL = "c.kind IN ('support', 'updates')";
const platformName = (kind: unknown) => PLATFORM_NAMES[kind as PlatformKind] ?? PLATFORM_NAMES.support;

const CHAT_PAGE = 50;
const CHAT_POLL_MAX = 200;

/** SQL matching the viewer's own `conversation_members` row, aliased `alias`. */
function viewerMemberSql(alias: string, viewer: ChatViewer): string {
  // COALESCE: the platform's row has no user_id, and NOT (NULL) would drop it from receipts
  return viewer.kind === 'platform' ? `${alias}.is_platform` : `COALESCE(${alias}.user_id = :viewerId, false)`;
}
/** SQL for "this message was sent by the viewer", over messages aliased `alias`. */
function viewerSentSql(alias: string, viewer: ChatViewer): string {
  // COALESCE: a platform message has no sender_user_id, and NOT (NULL) would drop it from unread counts
  return viewer.kind === 'platform' ? `${alias}.sender_is_platform` : `COALESCE(${alias}.sender_user_id = :viewerId, false)`;
}
const viewerReplacements = (viewer: ChatViewer) => (viewer.kind === 'user' ? { viewerId: viewer.userId } : {});

function toChatMessage(r: Record<string, unknown>, viewer: ChatViewer): ChatMessage {
  const platform = Boolean(r.sender_is_platform);
  const senderUserId = (r.sender_user_id as string | null) ?? null;
  return {
    id: String(r.id),
    body: (r.body as string) ?? '',
    attachmentUrl: (r.attachment_url as string | null) ?? null,
    card: (r.card as SoldMessageCard | null) ?? null,
    createdAt: isoOrNull(r.created_at as string) ?? new Date().toISOString(),
    clientId: (r.client_id as string) ?? '',
    sender: platform
      ? { kind: 'platform', userId: null, name: platformName(r.conversation_kind), photo: null }
      : { kind: 'user', userId: senderUserId, name: (r.sender_name as string) || 'Deleted account', photo: textOrNull(r.sender_photo) },
    mine: viewer.kind === 'platform' ? platform : !platform && senderUserId === viewer.userId,
  };
}

const MESSAGE_COLUMNS = `m.id, m.body, m.attachment_url, m.card, m.created_at, m.client_id,
  m.sender_user_id, m.sender_is_platform, su.name AS sender_name, su.photo AS sender_photo,
  (SELECT c.kind FROM conversations c WHERE c.id = m.conversation_id) AS conversation_kind`;

/**
 * Inbox rows from the viewer's side. A user sees every conversation they're
 * in; the platform sees its own threads, optionally filtered — `where`
 * is fixed SQL from the callers below, and search reaches it only as `:q`.
 */
async function conversationSummaries(
  viewer: ChatViewer, where = '', extra: Record<string, unknown> = {}, tail = '',
): Promise<ConversationSummary[]> {
  const platform = viewer.kind === 'platform';
  const rows = await sequelize.query<Record<string, unknown>>(
    `SELECT c.id, c.kind, c.status, c.title, c.photo, c.created_at,
            pu.id AS peer_id, pu.name AS peer_name, pu.email AS peer_email, pu.photo AS peer_photo,
            lm.body AS last_body, lm.attachment_url IS NOT NULL AS last_attachment,
            (${viewerSentSql('lm', viewer)}) AS last_mine, lm.created_at AS last_at,
            (SELECT count(*)::int FROM messages x
              WHERE x.conversation_id = c.id AND x.id > me.last_read_id
                AND NOT (${viewerSentSql('x', viewer)})) AS unread
       FROM conversations c
       JOIN conversation_members me ON me.conversation_id = c.id AND ${viewerMemberSql('me', viewer)}
       LEFT JOIN messages lm ON lm.id = c.last_message_id
       LEFT JOIN LATERAL (
         SELECT u.id, u.name, u.email, u.photo FROM conversation_members o JOIN users u ON u.id = o.user_id
          WHERE o.conversation_id = c.id ${platform ? '' : 'AND o.user_id <> :viewerId'}
          ORDER BY o.joined_at LIMIT 1
       ) pu ON ${platform ? 'TRUE' : "c.kind = 'direct'"}
      WHERE ${platform ? PLATFORM_KINDS_SQL : 'TRUE'} ${where}
      ORDER BY COALESCE(c.last_message_at, c.created_at) DESC, c.id
      ${tail}`,
    { type: QueryTypes.SELECT, replacements: { ...viewerReplacements(viewer), ...extra } },
  );
  return rows.map((r) => {
    const kind = r.kind as ConversationKind;
    const peer = r.peer_id
      ? { userId: r.peer_id as string, name: (r.peer_name as string) || (r.peer_email as string), email: r.peer_email as string, photo: textOrNull(r.peer_photo) }
      : null;
    const title = kind === 'group' ? ((r.title as string) || 'Group')
      : !platform && kind in PLATFORM_NAMES ? platformName(kind)
      : peer?.name ?? 'Deleted account';
    return {
      id: r.id as string,
      kind,
      status: r.status as ConversationStatus,
      title,
      photo: kind === 'group' ? textOrNull(r.photo) : peer?.photo ?? null,
      peer,
      lastMessage: r.last_at
        ? { body: (r.last_body as string) ?? '', hasAttachment: Boolean(r.last_attachment), mine: Boolean(r.last_mine), at: isoOrNull(r.last_at as string)! }
        : null,
      unread: num(r.unread),
    };
  });
}

/** Every conversation a user is in, most recent first. */
export function listUserConversations(userId: string): Promise<ConversationSummary[]> {
  return conversationSummaries({ kind: 'user', userId });
}

/** One conversation's inbox row from the viewer's side, or null if they aren't in it. */
export async function getConversationSummary(conversationId: string, viewer: ChatViewer): Promise<ConversationSummary | null> {
  const [row] = await conversationSummaries(viewer, 'AND c.id = :conversationId', { conversationId });
  return row ?? null;
}

export const SUPPORT_INBOX_FILTERS = {
  open: "c.kind = 'support' AND c.status = 'open'",
  unread: "c.kind = 'support' AND c.last_message_id > me.last_read_id AND NOT lm.sender_is_platform",
  resolved: "c.kind = 'support' AND c.status = 'resolved'",
  all: "c.kind = 'support'",
  // What went out as Pickbid, apart from the help desk so it never buries a question
  updates: "c.kind = 'updates'",
} as const;
export type SupportInboxFilter = keyof typeof SUPPORT_INBOX_FILTERS;

/**
 * The owner's inbox: support conversations, or the updates threads, that have
 * at least one message, a page at a time. Search matches the user's name or email.
 */
export async function listSupportInbox(opts: { filter: SupportInboxFilter; q: string; page: number; size: number }): Promise<{
  rows: ConversationSummary[]; hasMore: boolean;
}> {
  const search = opts.q ? 'AND EXISTS (SELECT 1 FROM users su WHERE su.id = c.created_by_id AND (su.name ILIKE :q OR su.email ILIKE :q))' : '';
  const rows = await conversationSummaries(
    { kind: 'platform' },
    `AND c.last_message_id > 0 AND ${SUPPORT_INBOX_FILTERS[opts.filter]} ${search}`,
    { q: likeParam(opts.q), limit: opts.size + 1, offset: (opts.page - 1) * opts.size },
    'LIMIT :limit OFFSET :offset',
  );
  return { rows: rows.slice(0, opts.size), hasMore: rows.length > opts.size };
}

/**
 * Unread messages across everything the viewer is in — the nav badge. Also
 * the delivered receipt: whoever asks has now received every message so far,
 * which is what turns the sender's tick grey-double. Usually updates nothing.
 */
export async function syncChat(viewer: ChatViewer): Promise<{ unread: number }> {
  const scope = viewer.kind === 'platform' ? "AND c.kind = 'support'" : '';
  await sequelize.query(
    `UPDATE conversation_members me SET last_delivered_id = c.last_message_id
       FROM conversations c
      WHERE c.id = me.conversation_id AND ${viewerMemberSql('me', viewer)} ${scope}
        AND c.last_message_id > me.last_delivered_id`,
    { replacements: viewerReplacements(viewer) },
  );
  const [row] = await sequelize.query<{ unread: number }>(
    `SELECT count(*)::int AS unread
       FROM conversation_members me
       JOIN conversations c ON c.id = me.conversation_id ${scope}
       JOIN messages x ON x.conversation_id = me.conversation_id AND x.id > me.last_read_id
      WHERE ${viewerMemberSql('me', viewer)} AND c.last_message_id > me.last_read_id
        AND NOT (${viewerSentSql('x', viewer)})`,
    { type: QueryTypes.SELECT, replacements: viewerReplacements(viewer) },
  );
  return { unread: num(row?.unread) };
}

/**
 * A user's one conversation of a platform kind, created with both members on first use.
 * Null if there's no such account. Get-or-create is race-safe: the partial
 * unique index makes a concurrent second insert a no-op, and its select then
 * sees the first one's committed row.
 */
async function getOrCreatePlatformConversation(userId: string, kind: PlatformKind): Promise<string | null> {
  return sequelize.transaction(async (transaction) => {
    const user = await UserModel.findByPk(userId, { attributes: ['id'], transaction });
    if (!user) return null;
    const id = uuidv4();
    const created = await sequelize.query<{ id: string }>(
      `INSERT INTO conversations (id, kind, created_by_id, status, created_at, updated_at)
       VALUES (:id, :kind, :userId, 'open', now(), now())
       ON CONFLICT (created_by_id) WHERE kind = '${kind}' DO NOTHING
       RETURNING id`,
      { type: QueryTypes.SELECT, replacements: { id, kind, userId }, transaction },
    );
    if (created.length) {
      await sequelize.query(
        `INSERT INTO conversation_members (id, conversation_id, user_id, is_platform, role, joined_at)
         VALUES (:userMember, :id, :userId, false, 'member', now()),
                (:platformMember, :id, NULL, true, 'admin', now())`,
        { replacements: { id, userId, userMember: uuidv4(), platformMember: uuidv4() }, transaction },
      );
      return id;
    }
    const [existing] = await sequelize.query<{ id: string }>(
      'SELECT id FROM conversations WHERE kind = :kind AND created_by_id = :userId',
      { type: QueryTypes.SELECT, replacements: { kind, userId }, transaction },
    );
    return existing?.id ?? null;
  });
}

/** A user's help desk conversation, created on first use. Null if there's no such account. */
export function getOrCreateSupportConversation(userId: string): Promise<string | null> {
  return getOrCreatePlatformConversation(userId, 'support');
}

/**
 * Post a notice to one user as Pickbid, in their updates thread. False if
 * there's no such account. `body` is the text of it even when a `card` is drawn
 * instead: inbox previews read it.
 */
export async function sendPickbidNotice(userId: string, body: string, card: SoldMessageCard | null = null): Promise<boolean> {
  const conversationId = await getOrCreatePlatformConversation(userId, 'updates');
  if (!conversationId) return false;
  await sendChatMessage(conversationId, { kind: 'platform' }, { body, attachmentUrl: null, card, clientId: uuidv4() });
  return true;
}

/** The viewer's membership of a conversation, or null if they aren't in it. */
async function chatMember(conversationId: string, viewer: ChatViewer, transaction?: Transaction) {
  const [row] = await sequelize.query<{ id: string; kind: ConversationKind; status: ConversationStatus }>(
    `SELECT me.id, c.kind, c.status
       FROM conversation_members me JOIN conversations c ON c.id = me.conversation_id
      WHERE me.conversation_id = :conversationId AND ${viewerMemberSql('me', viewer)}
        ${viewer.kind === 'platform' ? `AND ${PLATFORM_KINDS_SQL}` : ''}`,
    { type: QueryTypes.SELECT, replacements: { conversationId, ...viewerReplacements(viewer) }, transaction },
  );
  return row ?? null;
}

/**
 * A page of a thread. With `after`, the messages newer than that id, oldest
 * first (what a poll asks for). Otherwise the newest page, or the page before
 * `before` when scrolling back. Null if the viewer isn't in the conversation.
 */
export async function getChatThread(
  conversationId: string, viewer: ChatViewer, cursor: { after?: string; before?: string },
): Promise<ChatThreadPage | null> {
  const member = await chatMember(conversationId, viewer);
  if (!member) return null;

  const polling = cursor.after !== undefined;
  const bound = polling ? 'AND m.id > :after' : cursor.before !== undefined ? 'AND m.id < :before' : '';
  const limit = polling ? CHAT_POLL_MAX : CHAT_PAGE + 1;
  const rows = await sequelize.query<Record<string, unknown>>(
    `SELECT ${MESSAGE_COLUMNS}
       FROM messages m LEFT JOIN users su ON su.id = m.sender_user_id
      WHERE m.conversation_id = :conversationId ${bound}
      ORDER BY m.id ${polling ? 'ASC' : 'DESC'} LIMIT :limit`,
    { type: QueryTypes.SELECT, replacements: { conversationId, after: cursor.after, before: cursor.before, limit } },
  );
  const hasMore = !polling && rows.length > CHAT_PAGE;
  const page = polling ? rows : rows.slice(0, CHAT_PAGE).reverse();

  // The slowest other member decides the tick: read by everyone, or not yet
  const [receipts] = await sequelize.query<{ read: string | null; delivered: string | null }>(
    `SELECT min(last_read_id)::text AS read, min(last_delivered_id)::text AS delivered
       FROM conversation_members me
      WHERE me.conversation_id = :conversationId AND NOT (${viewerMemberSql('me', viewer)})`,
    { type: QueryTypes.SELECT, replacements: { conversationId, ...viewerReplacements(viewer) } },
  );
  return {
    messages: page.map((r) => toChatMessage(r, viewer)),
    hasMore,
    readUpTo: receipts?.read ?? '0',
    deliveredUpTo: receipts?.delivered ?? '0',
    status: member.status,
  };
}

/**
 * Post a message. Returns null if the viewer isn't in the conversation,
 * 'readonly' if only Pickbid posts there, and 'conflict' if `clientId` already
 * names someone else's message. A retry of the viewer's own send returns the
 * stored message instead of posting twice.
 *
 * The conversation row is locked before the insert, so messages in one
 * conversation take their ids in commit order — what lets a poll by id never
 * miss one. A user writing to support reopens a resolved conversation.
 */
export async function sendChatMessage(
  conversationId: string, viewer: ChatViewer,
  message: { body: string; attachmentUrl: string | null; card?: SoldMessageCard | null; clientId: string },
): Promise<ChatMessage | 'conflict' | 'readonly' | null> {
  const id = await sequelize.transaction(async (transaction) => {
    const member = await chatMember(conversationId, viewer, transaction);
    if (!member) return null;
    if (member.kind === 'updates' && viewer.kind === 'user') return 'readonly';
    await sequelize.query('SELECT id FROM conversations WHERE id = :conversationId FOR UPDATE',
      { replacements: { conversationId }, transaction });

    const platform = viewer.kind === 'platform';
    const inserted = await sequelize.query<{ id: string }>(
      `INSERT INTO messages (conversation_id, sender_user_id, sender_is_platform, body, attachment_url, card, client_id, created_at)
       VALUES (:conversationId, :senderUserId, :platform, :body, :attachmentUrl, CAST(:card AS jsonb), :clientId, now())
       ON CONFLICT (conversation_id, client_id) DO NOTHING
       RETURNING id::text`,
      {
        type: QueryTypes.SELECT, transaction,
        replacements: {
          conversationId, platform, clientId: message.clientId, body: message.body,
          attachmentUrl: message.attachmentUrl, card: message.card ? JSON.stringify(message.card) : null,
          senderUserId: viewer.kind === 'user' ? viewer.userId : null,
        },
      },
    );
    if (!inserted.length) {
      const [existing] = await sequelize.query<{ id: string; mine: boolean }>(
        `SELECT m.id::text, (${viewerSentSql('m', viewer)}) AS mine FROM messages m
          WHERE m.conversation_id = :conversationId AND m.client_id = :clientId`,
        { type: QueryTypes.SELECT, replacements: { conversationId, clientId: message.clientId, ...viewerReplacements(viewer) }, transaction },
      );
      return existing?.mine ? existing.id : 'conflict';
    }

    const messageId = inserted[0].id;
    await sequelize.query(
      `UPDATE conversations
          SET last_message_id = :messageId, last_message_at = now(), updated_at = now(),
              status = CASE WHEN kind = 'support' AND NOT :platform THEN 'open' ELSE status END
        WHERE id = :conversationId`,
      { replacements: { conversationId, messageId, platform }, transaction },
    );
    // Your own message is one you've read and received
    await sequelize.query(
      `UPDATE conversation_members me
          SET last_read_id = GREATEST(me.last_read_id, :messageId), last_delivered_id = GREATEST(me.last_delivered_id, :messageId)
        WHERE me.conversation_id = :conversationId AND ${viewerMemberSql('me', viewer)}`,
      { replacements: { conversationId, messageId, ...viewerReplacements(viewer) }, transaction },
    );
    return messageId;
  });
  if (id === null || id === 'conflict' || id === 'readonly') return id;

  const [row] = await sequelize.query<Record<string, unknown>>(
    `SELECT ${MESSAGE_COLUMNS} FROM messages m LEFT JOIN users su ON su.id = m.sender_user_id WHERE m.id = :id`,
    { type: QueryTypes.SELECT, replacements: { id } },
  );
  return toChatMessage(row, viewer);
}

/**
 * Mark the viewer's side read up to `upTo` — never past the conversation's
 * newest message, and never backwards. False if they aren't in it.
 */
export async function markChatRead(conversationId: string, viewer: ChatViewer, upTo: string): Promise<boolean> {
  const updated = await sequelize.query(
    `UPDATE conversation_members me
        SET last_read_id = GREATEST(me.last_read_id, LEAST(CAST(:upTo AS bigint), c.last_message_id)),
            last_delivered_id = GREATEST(me.last_delivered_id, LEAST(CAST(:upTo AS bigint), c.last_message_id))
       FROM conversations c
      WHERE c.id = me.conversation_id AND me.conversation_id = :conversationId
        AND ${viewerMemberSql('me', viewer)} ${viewer.kind === 'platform' ? `AND ${PLATFORM_KINDS_SQL}` : ''}
      RETURNING me.id`,
    { type: QueryTypes.SELECT, replacements: { conversationId, upTo, ...viewerReplacements(viewer) } },
  );
  return updated.length > 0;
}

/** Open or resolve a support conversation (the owner's call). False if it isn't one. */
export async function setSupportStatus(conversationId: string, status: ConversationStatus): Promise<boolean> {
  const updated = await sequelize.query(
    `UPDATE conversations SET status = :status, updated_at = now()
      WHERE id = :conversationId AND kind = 'support' RETURNING id`,
    { type: QueryTypes.SELECT, replacements: { conversationId, status } },
  );
  return updated.length > 0;
}

function toBroadcast(r: BroadcastModel): Broadcast {
  return {
    id: r.id,
    body: r.body,
    attachmentUrl: r.attachmentUrl ?? null,
    recipientCount: r.recipientCount,
    createdAt: r.createdAt.toISOString(),
  };
}

/**
 * Send one announcement to every account, as Pickbid, in their updates thread.
 * All or nothing, in one transaction of set-based statements, so nobody is left
 * out by a failure halfway. `clientId` is the broadcast's id: a retry finds the
 * first attempt's row and returns it instead of announcing twice.
 */
export async function sendBroadcast(
  message: { body: string; attachmentUrl: string | null; clientId: string },
): Promise<Broadcast> {
  const { body, attachmentUrl, clientId } = message;
  await sequelize.transaction(async (transaction) => {
    const claimed = await sequelize.query(
      `INSERT INTO broadcasts (id, body, attachment_url, created_at) VALUES (:clientId, :body, :attachmentUrl, now())
       ON CONFLICT (id) DO NOTHING RETURNING id`,
      { type: QueryTypes.SELECT, replacements: { clientId, body, attachmentUrl }, transaction },
    );
    if (!claimed.length) return;

    // Open the thread for everyone who hasn't had a message from Pickbid yet
    await sequelize.query(
      `WITH created AS (
         INSERT INTO conversations (id, kind, created_by_id, status, created_at, updated_at)
         SELECT gen_random_uuid()::text, 'updates', u.id, 'open', now(), now() FROM users u
         ON CONFLICT (created_by_id) WHERE kind = 'updates' DO NOTHING
         RETURNING id, created_by_id
       )
       INSERT INTO conversation_members (id, conversation_id, user_id, is_platform, role, joined_at)
       SELECT gen_random_uuid()::text, id, created_by_id, false, 'member', now() FROM created
       UNION ALL
       SELECT gen_random_uuid()::text, id, NULL, true, 'admin', now() FROM created`,
      { transaction },
    );

    // Each conversation is locked before its message takes an id, as in
    // `sendChatMessage`; in id order, so two broadcasts can't deadlock.
    const [sent] = await sequelize.query<{ count: number }>(
      `WITH target AS MATERIALIZED (
         SELECT id FROM conversations WHERE kind = 'updates' AND created_by_id IS NOT NULL ORDER BY id FOR UPDATE
       ), sent AS (
         INSERT INTO messages (conversation_id, sender_is_platform, body, attachment_url, client_id, created_at)
         SELECT id, true, :body, :attachmentUrl, :clientId, now() FROM target
         RETURNING id
       )
       SELECT count(*)::int AS count FROM sent`,
      { type: QueryTypes.SELECT, replacements: { body, attachmentUrl, clientId }, transaction },
    );
    await sequelize.query(
      `UPDATE conversations c SET last_message_id = m.id, last_message_at = now(), updated_at = now()
         FROM messages m
        WHERE c.kind = 'updates' AND m.conversation_id = c.id AND m.client_id = :clientId`,
      { replacements: { clientId }, transaction },
    );
    // The platform has read what it just sent
    await sequelize.query(
      `UPDATE conversation_members me SET last_read_id = m.id, last_delivered_id = m.id
         FROM messages m JOIN conversations c ON c.id = m.conversation_id AND c.kind = 'updates'
        WHERE me.conversation_id = c.id AND me.is_platform AND m.client_id = :clientId`,
      { replacements: { clientId }, transaction },
    );
    await BroadcastModel.update({ recipientCount: num(sent?.count) }, { where: { id: clientId }, transaction });
  });
  return toBroadcast(await BroadcastModel.findByPk(clientId, { rejectOnEmpty: true }));
}

/** The owner's past announcements, newest first. */
export async function listBroadcasts(opts: { page: number; size: number }): Promise<{ rows: Broadcast[]; hasMore: boolean }> {
  const rows = await BroadcastModel.findAll({
    order: [['createdAt', 'DESC'], ['id', 'ASC']],
    limit: opts.size + 1,
    offset: (opts.page - 1) * opts.size,
  });
  return { rows: rows.slice(0, opts.size).map(toBroadcast), hasMore: rows.length > opts.size };
}
