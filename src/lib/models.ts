import {
  Model,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  CreationOptional,
  ForeignKey,
} from 'sequelize';
import { sequelize } from './db';
import type { SoldMessageCard } from './types';

// ── User ──────────────────────────────────────────────────────────────────────
export class UserModel extends Model<
  InferAttributes<UserModel>,
  InferCreationAttributes<UserModel, { omit: 'updatedAt' }>
> {
  declare id: string;
  declare email: string;
  declare name: CreationOptional<string>;
  declare photo: CreationOptional<string>;
  declare battingType: CreationOptional<string>;
  declare bowlingType: CreationOptional<string>;
  declare role: CreationOptional<string>;
  declare isWicketKeeper: CreationOptional<boolean>;
  declare contactNumber: CreationOptional<string | null>;
  declare idProofType: CreationOptional<string | null>;
  declare idProofUrl: CreationOptional<string | null>;
  declare profileCompleted: CreationOptional<boolean>;
  declare profilePublic: CreationOptional<boolean>;
  declare updatedAt: CreationOptional<Date>;
}

UserModel.init(
  {
    id:               { type: DataTypes.STRING,  primaryKey: true },
    email:            { type: DataTypes.STRING,  allowNull: false, defaultValue: '' },
    name:             { type: DataTypes.STRING,  allowNull: false, defaultValue: '' },
    photo:            { type: DataTypes.TEXT,    allowNull: false, defaultValue: '' },
    battingType:      { type: DataTypes.STRING,  allowNull: false, defaultValue: 'Right-Hand Bat' },
    bowlingType:      { type: DataTypes.STRING,  allowNull: false, defaultValue: 'N/A' },
    role:             { type: DataTypes.STRING,  allowNull: false, defaultValue: 'Batter' },
    isWicketKeeper:   { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    contactNumber:    { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    idProofType:      { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    idProofUrl:       { type: DataTypes.TEXT,    allowNull: true,  defaultValue: null },
    profileCompleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    profilePublic:    { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    updatedAt:        { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'UserModel', tableName: 'users', timestamps: false, underscored: true }
);

// ── League ────────────────────────────────────────────────────────────────────
export class LeagueModel extends Model<
  InferAttributes<LeagueModel>,
  InferCreationAttributes<LeagueModel, { omit: 'createdAt' }>
> {
  declare id: string;
  declare name: string;
  declare totalPlayers: number;
  declare conductedBy: string;
  declare creatorId: ForeignKey<UserModel['id']>;
  declare templateId: CreationOptional<string>;
  declare cardStyle: CreationOptional<string>;
  declare logoUrl: CreationOptional<string>;
  declare isPublic: CreationOptional<boolean>;
  declare joinCode: CreationOptional<string | null>;
  declare registrationClosed: CreationOptional<boolean>;
  declare pickPreference: CreationOptional<string[] | null>;
  declare certificatesReleasedAt: CreationOptional<Date | null>;
  declare certificateStyle: CreationOptional<string>;
  declare idProofRequired: CreationOptional<boolean>;
  declare paymentProofRequired: CreationOptional<boolean>;
  declare rosterVisibleToPlayers: CreationOptional<boolean>;
  declare playersCanDeleteCards: CreationOptional<boolean>;
  declare basePrice: CreationOptional<number | null>;
  declare minSquadSize: CreationOptional<number | null>;
  declare maxSquadSize: CreationOptional<number | null>;
  // Tournament Hub — the public address and the optional details it shows
  declare slug: string;
  declare shortName: CreationOptional<string | null>;
  declare season: CreationOptional<string | null>;
  declare description: CreationOptional<string | null>;
  declare venue: CreationOptional<string | null>;
  declare startDate: CreationOptional<string | null>;
  declare endDate: CreationOptional<string | null>;
  declare auctionAt: CreationOptional<Date | null>;
  declare overs: CreationOptional<number | null>;
  declare ballType: CreationOptional<string | null>;
  declare coverUrl: CreationOptional<string | null>;
  declare hubHiddenSections: CreationOptional<string[] | null>;
  declare createdAt: CreationOptional<Date>;
}

LeagueModel.init(
  {
    id:                 { type: DataTypes.STRING,  primaryKey: true },
    name:               { type: DataTypes.STRING,  allowNull: false },
    totalPlayers:       { type: DataTypes.INTEGER, allowNull: false },
    conductedBy:        { type: DataTypes.STRING,  allowNull: false },
    creatorId:          { type: DataTypes.STRING,  allowNull: false },
    templateId:         { type: DataTypes.STRING,  allowNull: false, defaultValue: 'classic-green' },
    cardStyle:          { type: DataTypes.STRING,  allowNull: false, defaultValue: 'spotlight' },
    logoUrl:            { type: DataTypes.TEXT,    allowNull: false, defaultValue: '' },
    isPublic:           { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    joinCode:           { type: DataTypes.STRING(8), allowNull: true, defaultValue: null },
    registrationClosed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    pickPreference:     { type: DataTypes.JSONB,   allowNull: true,  defaultValue: null },
    certificatesReleasedAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    certificateStyle:   { type: DataTypes.STRING,  allowNull: false, defaultValue: 'classic' },
    idProofRequired:    { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    paymentProofRequired: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Both default true — that's how every league behaved before these existed
    rosterVisibleToPlayers: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    playersCanDeleteCards:  { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // Null until an organizer sets it — the reserve-per-slot rule is off until then
    basePrice:          { type: DataTypes.INTEGER, allowNull: true,  defaultValue: null },
    minSquadSize:       { type: DataTypes.INTEGER, allowNull: true,  defaultValue: null },
    maxSquadSize:       { type: DataTypes.INTEGER, allowNull: true,  defaultValue: null },
    // Unique; generated from the name on create (see `uniqueLeagueSlug`)
    slug:               { type: DataTypes.STRING(80), allowNull: false, unique: true },
    shortName:          { type: DataTypes.STRING(40),  allowNull: true, defaultValue: null },
    season:             { type: DataTypes.STRING(60),  allowNull: true, defaultValue: null },
    description:        { type: DataTypes.TEXT,        allowNull: true, defaultValue: null },
    venue:              { type: DataTypes.STRING(160), allowNull: true, defaultValue: null },
    startDate:          { type: DataTypes.DATEONLY,    allowNull: true, defaultValue: null },
    endDate:            { type: DataTypes.DATEONLY,    allowNull: true, defaultValue: null },
    auctionAt:          { type: DataTypes.DATE,        allowNull: true, defaultValue: null },
    overs:              { type: DataTypes.INTEGER,     allowNull: true, defaultValue: null },
    ballType:           { type: DataTypes.STRING(40),  allowNull: true, defaultValue: null },
    coverUrl:           { type: DataTypes.TEXT,        allowNull: true, defaultValue: null },
    hubHiddenSections:  { type: DataTypes.JSONB,       allowNull: true, defaultValue: null },
    createdAt:          { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'LeagueModel', tableName: 'leagues', timestamps: false, underscored: true }
);

// ── Team ──────────────────────────────────────────────────────────────────────
export class TeamModel extends Model<
  InferAttributes<TeamModel>,
  InferCreationAttributes<TeamModel, { omit: 'createdAt' }>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare name: string;
  declare colorHex: CreationOptional<string>;
  declare budget: CreationOptional<number>;
  declare maxPlayers: CreationOptional<number>;
  declare logoUrl: CreationOptional<string>;
  declare createdAt: CreationOptional<Date>;
}

TeamModel.init(
  {
    id:         { type: DataTypes.STRING,  primaryKey: true },
    leagueId:   { type: DataTypes.STRING,  allowNull: false },
    name:       { type: DataTypes.STRING,  allowNull: false },
    colorHex:   { type: DataTypes.STRING,  allowNull: false, defaultValue: '#22c55e' },
    budget:     { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10000000 },
    maxPlayers: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 11 },
    logoUrl:    { type: DataTypes.TEXT,    allowNull: false, defaultValue: '' },
    createdAt:  { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'TeamModel', tableName: 'teams', timestamps: false, underscored: true }
);

// ── Player ────────────────────────────────────────────────────────────────────
export class PlayerModel extends Model<
  InferAttributes<PlayerModel>,
  // `createdAt` stays settable, as on matches: a spreadsheet import staggers it
  // so the roster keeps the sheet's order.
  InferCreationAttributes<PlayerModel>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare userId: CreationOptional<string | null>;
  declare name: string;
  declare photo: CreationOptional<string>;
  declare battingType: string;
  declare bowlingType: string;
  declare role: string;
  declare isWicketKeeper: CreationOptional<boolean>;
  declare creatorToken: string;
  declare contactNumber: CreationOptional<string | null>;
  declare paymentProofUrl: CreationOptional<string | null>;
  declare paymentReceived: CreationOptional<boolean>;
  /** The linked account's ID proof shows on this league's register: self-registered cards only. */
  declare idProofShared: CreationOptional<boolean>;
  // Auction
  declare teamId: CreationOptional<string | null>;
  declare soldPrice: CreationOptional<number | null>;
  declare isUnsold: CreationOptional<boolean>;
  declare isIcon: CreationOptional<boolean>;
  /** What a pre-assigned (`isIcon`) player is: null for an icon, 'Owner', or a custom role. */
  declare preAssignedRole: CreationOptional<string | null>;
  // Stats
  declare statsMatches: CreationOptional<number | null>;
  declare statsRuns: CreationOptional<number | null>;
  declare statsWickets: CreationOptional<number | null>;
  declare statsAverage: CreationOptional<number | null>;
  declare statsSR: CreationOptional<number | null>;
  declare createdAt: CreationOptional<Date>;
}

PlayerModel.init(
  {
    id:             { type: DataTypes.STRING,  primaryKey: true },
    leagueId:       { type: DataTypes.STRING,  allowNull: false },
    userId:         { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    name:           { type: DataTypes.STRING,  allowNull: false },
    photo:          { type: DataTypes.TEXT,    allowNull: false, defaultValue: '' },
    battingType:    { type: DataTypes.STRING,  allowNull: false },
    bowlingType:    { type: DataTypes.STRING,  allowNull: false },
    role:           { type: DataTypes.STRING,  allowNull: false },
    isWicketKeeper: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    creatorToken:   { type: DataTypes.STRING,  allowNull: false },
    contactNumber:  { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    paymentProofUrl:{ type: DataTypes.TEXT,    allowNull: true,  defaultValue: null },
    paymentReceived:{ type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    idProofShared:  { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    teamId:        { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    soldPrice:      { type: DataTypes.INTEGER, allowNull: true,  defaultValue: null },
    isUnsold:       { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isIcon:         { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    preAssignedRole:{ type: DataTypes.STRING(24), allowNull: true, defaultValue: null },
    statsMatches:   { type: DataTypes.INTEGER, allowNull: true,  defaultValue: null },
    statsRuns:      { type: DataTypes.INTEGER, allowNull: true,  defaultValue: null },
    statsWickets:   { type: DataTypes.INTEGER, allowNull: true,  defaultValue: null },
    statsAverage:   { type: DataTypes.FLOAT,   allowNull: true,  defaultValue: null },
    statsSR:        { type: DataTypes.FLOAT,   allowNull: true,  defaultValue: null, field: 'stats_sr' },
    createdAt:      { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'PlayerModel', tableName: 'players', timestamps: false, underscored: true }
);

// ── Match ─────────────────────────────────────────────────────────────────────
export class MatchModel extends Model<
  InferAttributes<MatchModel>,
  // `createdAt` stays settable: generated fixtures stagger it to keep round order.
  InferCreationAttributes<MatchModel>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare team1Id: string;
  declare team2Id: string;
  declare team1Score: CreationOptional<string | null>;
  declare team2Score: CreationOptional<string | null>;
  declare winnerTeamId: CreationOptional<string | null>;
  declare matchDate: CreationOptional<string | null>;
  /** Null for a league-stage match; otherwise one of `MATCH_STAGES`. */
  declare stage: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}

MatchModel.init(
  {
    id:            { type: DataTypes.STRING,   primaryKey: true },
    leagueId:      { type: DataTypes.STRING,   allowNull: false },
    team1Id:       { type: DataTypes.STRING,   allowNull: false },
    team2Id:       { type: DataTypes.STRING,   allowNull: false },
    team1Score:    { type: DataTypes.STRING,   allowNull: true },
    team2Score:    { type: DataTypes.STRING,   allowNull: true },
    winnerTeamId:  { type: DataTypes.STRING,   allowNull: true },
    matchDate:     { type: DataTypes.DATEONLY, allowNull: true },
    stage:         { type: DataTypes.STRING(20), allowNull: true, defaultValue: null },
    createdAt:     { type: DataTypes.DATE,     allowNull: true, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'MatchModel', tableName: 'matches', timestamps: false, underscored: true }
);

// ── Team Official ───────────────────────────────────────────────────────────────
export class TeamOfficialModel extends Model<
  InferAttributes<TeamOfficialModel>,
  InferCreationAttributes<TeamOfficialModel, { omit: 'createdAt' }>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare teamId: ForeignKey<TeamModel['id']>;
  declare name: string;
  declare contactNumber: CreationOptional<string | null>;
  declare role: CreationOptional<string>;
  declare photo: CreationOptional<string>;
  declare createdAt: CreationOptional<Date>;
}

TeamOfficialModel.init(
  {
    id:            { type: DataTypes.STRING,  primaryKey: true },
    leagueId:      { type: DataTypes.STRING,  allowNull: false },
    teamId:        { type: DataTypes.STRING,  allowNull: false },
    name:          { type: DataTypes.STRING,  allowNull: false },
    contactNumber: { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    role:          { type: DataTypes.STRING,  allowNull: false, defaultValue: 'Official' },
    photo:         { type: DataTypes.TEXT,    allowNull: false, defaultValue: '' },
    createdAt:     { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'TeamOfficialModel', tableName: 'team_officials', timestamps: false, underscored: true }
);

// ── Sponsor ───────────────────────────────────────────────────────────────────
export class SponsorModel extends Model<
  InferAttributes<SponsorModel>,
  InferCreationAttributes<SponsorModel, { omit: 'createdAt' }>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare name: string;
  declare logoUrl: CreationOptional<string>;
  declare website: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}

SponsorModel.init(
  {
    id:        { type: DataTypes.STRING,  primaryKey: true },
    leagueId:  { type: DataTypes.STRING,  allowNull: false },
    name:      { type: DataTypes.STRING,  allowNull: false },
    logoUrl:   { type: DataTypes.TEXT,    allowNull: false, defaultValue: '' },
    website:   { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    createdAt: { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'SponsorModel', tableName: 'sponsors', timestamps: false, underscored: true }
);

// ── League Award ──────────────────────────────────────────────────────────────
// Organizer-named honours (Winners, MVP, …). `recipientName` is a snapshot that
// outlives the optional team/card links, which go null when those are deleted.
export class LeagueAwardModel extends Model<
  InferAttributes<LeagueAwardModel>,
  InferCreationAttributes<LeagueAwardModel, { omit: 'createdAt' | 'updatedAt' }>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare title: string;
  declare recipientName: CreationOptional<string>;
  declare teamId: CreationOptional<string | null>;
  declare playerId: CreationOptional<string | null>;
  declare details: CreationOptional<string | null>;
  declare position: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

LeagueAwardModel.init(
  {
    id:            { type: DataTypes.STRING,  primaryKey: true },
    leagueId:      { type: DataTypes.STRING,  allowNull: false },
    title:         { type: DataTypes.STRING,  allowNull: false },
    recipientName: { type: DataTypes.STRING,  allowNull: false, defaultValue: '' },
    teamId:        { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    playerId:      { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    details:       { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    position:      { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt:     { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
    updatedAt:     { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'LeagueAwardModel', tableName: 'league_awards', timestamps: false, underscored: true }
);

// ── League Ledger ─────────────────────────────────────────────────────────────
// At most one per league: the optional markdown income/expense sheet. No row
// means the organizers never started one, which is the normal case.
export class LeagueLedgerModel extends Model<
  InferAttributes<LeagueLedgerModel>,
  InferCreationAttributes<LeagueLedgerModel, { omit: 'createdAt' | 'updatedAt' }>
> {
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare content: CreationOptional<string>;
  declare published: CreationOptional<boolean>;
  declare updatedBy: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

LeagueLedgerModel.init(
  {
    leagueId:  { type: DataTypes.STRING,  primaryKey: true },
    content:   { type: DataTypes.TEXT,    allowNull: false, defaultValue: '' },
    published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    updatedBy: { type: DataTypes.STRING,  allowNull: true,  defaultValue: null },
    createdAt: { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
    updatedAt: { type: DataTypes.DATE,    allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'LeagueLedgerModel', tableName: 'league_ledgers', timestamps: false, underscored: true }
);

// ── League Co-Organizer ───────────────────────────────────────────────────────
// A user the creator has invited to help run a league: co-organizers get the
// same management access as the creator except deleting the league or managing
// the co-organizer list itself.
export class LeagueCoOrganizerModel extends Model<
  InferAttributes<LeagueCoOrganizerModel>,
  InferCreationAttributes<LeagueCoOrganizerModel, { omit: 'createdAt' }>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare userId: ForeignKey<UserModel['id']>;
  declare addedBy: ForeignKey<UserModel['id']>;
  declare createdAt: CreationOptional<Date>;
}

LeagueCoOrganizerModel.init(
  {
    id:        { type: DataTypes.STRING, primaryKey: true },
    leagueId:  { type: DataTypes.STRING, allowNull: false },
    userId:    { type: DataTypes.STRING, allowNull: false },
    addedBy:   { type: DataTypes.STRING, allowNull: false },
    createdAt: { type: DataTypes.DATE,   allowNull: true, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'LeagueCoOrganizerModel', tableName: 'league_co_organizers', timestamps: false, underscored: true }
);

// ── Auction Live State ──────────────────────────────────────────────────────────
// One ephemeral JSON blob per league: the creator's auction page writes it on
// each transition and spectators poll it to mirror the auction in real time.
export class AuctionLiveModel extends Model<
  InferAttributes<AuctionLiveModel>,
  InferCreationAttributes<AuctionLiveModel>
> {
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare state: CreationOptional<object | null>;
  declare updatedAt: CreationOptional<Date>;
}

AuctionLiveModel.init(
  {
    leagueId:  { type: DataTypes.STRING, primaryKey: true },
    state:     { type: DataTypes.JSONB,  allowNull: true, defaultValue: null },
    updatedAt: { type: DataTypes.DATE,   allowNull: true, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'AuctionLiveModel', tableName: 'auction_live', timestamps: false, underscored: true }
);

// ── Auction Change Log ──────────────────────────────────────────────────────────
// Append-only record of every write to a player's auction result. Names are
// snapshots, not joins: the log must stay readable after the card, team or
// account it mentions is gone. See the migration for the full reasoning.
export class AuctionChangeModel extends Model<
  InferAttributes<AuctionChangeModel>,
  InferCreationAttributes<AuctionChangeModel>
> {
  declare id: string;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare action: string;
  declare source: CreationOptional<string>;
  declare playerId: CreationOptional<string | null>;
  declare playerName: CreationOptional<string>;
  declare fromTeamName: CreationOptional<string | null>;
  declare toTeamName: CreationOptional<string | null>;
  declare fromPrice: CreationOptional<number | null>;
  declare toPrice: CreationOptional<number | null>;
  declare actorId: CreationOptional<string | null>;
  declare actorName: CreationOptional<string>;
  declare createdAt: CreationOptional<Date>;
}

AuctionChangeModel.init(
  {
    id:           { type: DataTypes.STRING,     primaryKey: true },
    leagueId:     { type: DataTypes.STRING,     allowNull: false },
    action:       { type: DataTypes.STRING(16), allowNull: false },
    source:       { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'other' },
    playerId:     { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    playerName:   { type: DataTypes.STRING,     allowNull: false, defaultValue: '' },
    fromTeamName: { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    toTeamName:   { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    fromPrice:    { type: DataTypes.INTEGER,    allowNull: true,  defaultValue: null },
    toPrice:      { type: DataTypes.INTEGER,    allowNull: true,  defaultValue: null },
    actorId:      { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    actorName:    { type: DataTypes.STRING,     allowNull: false, defaultValue: '' },
    createdAt:    { type: DataTypes.DATE,       allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'AuctionChangeModel', tableName: 'auction_changes', timestamps: false, underscored: true }
);

// ── Match Scorecard ───────────────────────────────────────────────────────────
// One per scored match: the ball-by-ball log (`setup` + `events`) the scoring
// engine replays. `summary` and `playerLines` are caches derived from the log
// on every save; `version` guards concurrent scorers. See the migration.
export class MatchScorecardModel extends Model<
  InferAttributes<MatchScorecardModel>,
  InferCreationAttributes<MatchScorecardModel, { omit: 'createdAt' }>
> {
  declare matchId: ForeignKey<MatchModel['id']>;
  declare leagueId: ForeignKey<LeagueModel['id']>;
  declare setup: object;
  declare events: CreationOptional<object[]>;
  declare version: CreationOptional<number>;
  declare phase: CreationOptional<string>;
  declare summary: CreationOptional<object | null>;
  declare playerLines: CreationOptional<object[] | null>;
  declare updatedBy: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

MatchScorecardModel.init(
  {
    matchId:     { type: DataTypes.STRING,     primaryKey: true },
    leagueId:    { type: DataTypes.STRING,     allowNull: false },
    setup:       { type: DataTypes.JSONB,      allowNull: false },
    events:      { type: DataTypes.JSONB,      allowNull: false, defaultValue: [] },
    version:     { type: DataTypes.INTEGER,    allowNull: false, defaultValue: 0 },
    phase:       { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pre' },
    summary:     { type: DataTypes.JSONB,      allowNull: true,  defaultValue: null },
    playerLines: { type: DataTypes.JSONB,      allowNull: true,  defaultValue: null },
    updatedBy:   { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    createdAt:   { type: DataTypes.DATE,       allowNull: true,  defaultValue: DataTypes.NOW },
    updatedAt:   { type: DataTypes.DATE,       allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'MatchScorecardModel', tableName: 'match_scorecards', timestamps: false, underscored: true }
);

// ── User Badge ────────────────────────────────────────────────────────────────
// One row per badge *tier* a user has earned. Definitions live in code
// (`src/lib/badges.ts`), not in a table — this records only who earned what and
// when. The composite primary key makes awarding idempotent; earned rows are
// never deleted, so a badge stays earned even if the stat behind it later drops.
export class UserBadgeModel extends Model<
  InferAttributes<UserBadgeModel>,
  InferCreationAttributes<UserBadgeModel>
> {
  declare userId: ForeignKey<UserModel['id']>;
  declare badgeId: string;
  declare tier: number;
  declare earnedAt: CreationOptional<Date>;
}

UserBadgeModel.init(
  {
    userId:   { type: DataTypes.STRING,     primaryKey: true },
    badgeId:  { type: DataTypes.STRING(48), primaryKey: true },
    tier:     { type: DataTypes.SMALLINT,   primaryKey: true },
    earnedAt: { type: DataTypes.DATE,       allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'UserBadgeModel', tableName: 'user_badges', timestamps: false, underscored: true }
);

// ── User Streak ───────────────────────────────────────────────────────────────
// Running totals for one streak kind per user — no activity log. `history` is a
// bitmask of the last 52 periods, bit 0 being `lastPeriod`. Written only by the
// single-statement upsert in `recordWeeklyActivity`.
export class UserStreakModel extends Model<
  InferAttributes<UserStreakModel>,
  InferCreationAttributes<UserStreakModel>
> {
  declare userId: ForeignKey<UserModel['id']>;
  declare kind: string;
  declare currentCount: CreationOptional<number>;
  declare longestCount: CreationOptional<number>;
  declare lastPeriod: string;
  declare history: CreationOptional<string>;
  declare updatedAt: CreationOptional<Date>;
}

UserStreakModel.init(
  {
    userId:       { type: DataTypes.STRING,     primaryKey: true },
    kind:         { type: DataTypes.STRING(24), primaryKey: true },
    currentCount: { type: DataTypes.INTEGER,    allowNull: false, defaultValue: 0 },
    longestCount: { type: DataTypes.INTEGER,    allowNull: false, defaultValue: 0 },
    lastPeriod:   { type: DataTypes.DATEONLY,   allowNull: false },
    // BIGINT arrives from pg as a string; 52 bits fit a JS number exactly
    history:      { type: DataTypes.BIGINT,     allowNull: false, defaultValue: 0 },
    updatedAt:    { type: DataTypes.DATE,       allowNull: true,  defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'UserStreakModel', tableName: 'user_streaks', timestamps: false, underscored: true }
);

// ── Activity log ──────────────────────────────────────────────────────────────
// What accounts did, and the days they were here. Both are written and read by
// raw SQL in store.ts; see the migration for why they are two tables.
export class UserActivityModel extends Model<
  InferAttributes<UserActivityModel>,
  InferCreationAttributes<UserActivityModel>
> {
  // BIGINT arrives from pg as a string
  declare id: CreationOptional<string>;
  declare userId: ForeignKey<UserModel['id']>;
  declare action: string;
  declare leagueId: CreationOptional<string | null>;
  declare leagueName: CreationOptional<string | null>;
  declare subject: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}

UserActivityModel.init(
  {
    id:         { type: DataTypes.BIGINT,     primaryKey: true, autoIncrement: true },
    userId:     { type: DataTypes.STRING,     allowNull: false },
    action:     { type: DataTypes.STRING(48), allowNull: false },
    leagueId:   { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    leagueName: { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    subject:    { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    createdAt:  { type: DataTypes.DATE,       allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'UserActivityModel', tableName: 'user_activity', timestamps: false, underscored: true }
);

export class UserActiveDayModel extends Model<
  InferAttributes<UserActiveDayModel>,
  InferCreationAttributes<UserActiveDayModel>
> {
  declare userId: ForeignKey<UserModel['id']>;
  declare day: string;
  declare firstSeenAt: CreationOptional<Date>;
  declare lastSeenAt: CreationOptional<Date>;
}

UserActiveDayModel.init(
  {
    userId:      { type: DataTypes.STRING,   primaryKey: true },
    day:         { type: DataTypes.DATEONLY, primaryKey: true },
    firstSeenAt: { type: DataTypes.DATE,     allowNull: false, defaultValue: DataTypes.NOW },
    lastSeenAt:  { type: DataTypes.DATE,     allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'UserActiveDayModel', tableName: 'user_active_days', timestamps: false, underscored: true }
);

// ── Chat ──────────────────────────────────────────────────────────────────────
// Every kind of conversation shares the first three tables; see the
// chat migration for the model. Reads and sends are raw SQL in store.ts (the
// send's ordering depends on its row lock), so these declare the schema only.
export class ConversationModel extends Model<
  InferAttributes<ConversationModel>,
  InferCreationAttributes<ConversationModel>
> {
  declare id: string;
  declare kind: string;
  declare title: CreationOptional<string | null>;
  declare photo: CreationOptional<string | null>;
  declare createdById: CreationOptional<string | null>;
  declare status: CreationOptional<string>;
  // BIGINT arrives from pg as a string
  declare lastMessageId: CreationOptional<string>;
  declare lastMessageAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

ConversationModel.init(
  {
    id:            { type: DataTypes.STRING,     primaryKey: true },
    kind:          { type: DataTypes.STRING(16), allowNull: false },
    title:         { type: DataTypes.STRING(80), allowNull: true,  defaultValue: null },
    photo:         { type: DataTypes.TEXT,       allowNull: true,  defaultValue: null },
    createdById:   { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    status:        { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'open' },
    lastMessageId: { type: DataTypes.BIGINT,     allowNull: false, defaultValue: 0 },
    lastMessageAt: { type: DataTypes.DATE,       allowNull: true,  defaultValue: null },
    createdAt:     { type: DataTypes.DATE,       allowNull: false, defaultValue: DataTypes.NOW },
    updatedAt:     { type: DataTypes.DATE,       allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'ConversationModel', tableName: 'conversations', underscored: true }
);

export class ConversationMemberModel extends Model<
  InferAttributes<ConversationMemberModel>,
  InferCreationAttributes<ConversationMemberModel>
> {
  declare id: string;
  declare conversationId: string;
  declare userId: CreationOptional<string | null>;
  declare isPlatform: CreationOptional<boolean>;
  declare role: CreationOptional<string>;
  declare lastReadId: CreationOptional<string>;
  declare lastDeliveredId: CreationOptional<string>;
  declare joinedAt: CreationOptional<Date>;
}

ConversationMemberModel.init(
  {
    id:              { type: DataTypes.STRING,     primaryKey: true },
    conversationId:  { type: DataTypes.STRING,     allowNull: false },
    userId:          { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    isPlatform:      { type: DataTypes.BOOLEAN,    allowNull: false, defaultValue: false },
    role:            { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'member' },
    lastReadId:      { type: DataTypes.BIGINT,     allowNull: false, defaultValue: 0 },
    lastDeliveredId: { type: DataTypes.BIGINT,     allowNull: false, defaultValue: 0 },
    joinedAt:        { type: DataTypes.DATE,       allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'ConversationMemberModel', tableName: 'conversation_members', timestamps: false, underscored: true }
);

export class MessageModel extends Model<
  InferAttributes<MessageModel>,
  InferCreationAttributes<MessageModel>
> {
  declare id: CreationOptional<string>;
  declare conversationId: string;
  declare senderUserId: CreationOptional<string | null>;
  declare senderIsPlatform: CreationOptional<boolean>;
  declare body: CreationOptional<string>;
  declare attachmentUrl: CreationOptional<string | null>;
  declare card: CreationOptional<SoldMessageCard | null>;
  declare clientId: string;
  declare createdAt: CreationOptional<Date>;
}

MessageModel.init(
  {
    id:               { type: DataTypes.BIGINT,     primaryKey: true, autoIncrement: true },
    conversationId:   { type: DataTypes.STRING,     allowNull: false },
    senderUserId:     { type: DataTypes.STRING,     allowNull: true,  defaultValue: null },
    senderIsPlatform: { type: DataTypes.BOOLEAN,    allowNull: false, defaultValue: false },
    body:             { type: DataTypes.TEXT,       allowNull: false, defaultValue: '' },
    attachmentUrl:    { type: DataTypes.TEXT,       allowNull: true,  defaultValue: null },
    card:             { type: DataTypes.JSONB,      allowNull: true,  defaultValue: null },
    clientId:         { type: DataTypes.STRING(64), allowNull: false },
    createdAt:        { type: DataTypes.DATE,       allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'MessageModel', tableName: 'messages', timestamps: false, underscored: true }
);

export class BroadcastModel extends Model<
  InferAttributes<BroadcastModel>,
  InferCreationAttributes<BroadcastModel>
> {
  declare id: string;
  declare body: CreationOptional<string>;
  declare attachmentUrl: CreationOptional<string | null>;
  declare recipientCount: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
}

BroadcastModel.init(
  {
    id:             { type: DataTypes.STRING(64), primaryKey: true },
    body:           { type: DataTypes.TEXT,       allowNull: false, defaultValue: '' },
    attachmentUrl:  { type: DataTypes.TEXT,       allowNull: true,  defaultValue: null },
    recipientCount: { type: DataTypes.INTEGER,    allowNull: false, defaultValue: 0 },
    createdAt:      { type: DataTypes.DATE,       allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, modelName: 'BroadcastModel', tableName: 'broadcasts', timestamps: false, underscored: true }
);

// ── Associations ──────────────────────────────────────────────────────────────
// Every model above sets `modelName` explicitly, and it must. Without it
// Sequelize names a model after its class — which the production minifier
// renames to one letter — and builds association accessors from that name:
// `set${singularize(name)}`. When `UserModel` was minified to `s`,
// `singularize('s')` is '', so `belongsTo(UserModel)` installed accessors
// called plain `get`/`set`/`create` over `Model.prototype`'s own, and every
// league insert recursed until the stack overflowed. Dev never showed it,
// because dev doesn't minify. `assertNoShadowedMethods` below fails loudly at
// load time if an accessor ever lands on a built-in method again.
UserModel.hasMany(LeagueModel,  { foreignKey: 'creatorId', onDelete: 'CASCADE' });
LeagueModel.belongsTo(UserModel, { foreignKey: 'creatorId' });

LeagueModel.hasMany(TeamModel,   { foreignKey: 'leagueId', onDelete: 'CASCADE' });
TeamModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

LeagueModel.hasMany(PlayerModel,  { foreignKey: 'leagueId', onDelete: 'CASCADE' });
PlayerModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

LeagueModel.hasMany(MatchModel,   { foreignKey: 'leagueId', onDelete: 'CASCADE' });
MatchModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

MatchModel.hasOne(MatchScorecardModel,    { foreignKey: 'matchId', onDelete: 'CASCADE' });
MatchScorecardModel.belongsTo(MatchModel, { foreignKey: 'matchId' });

LeagueModel.hasMany(TeamOfficialModel,   { foreignKey: 'leagueId', onDelete: 'CASCADE' });
TeamOfficialModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

TeamModel.hasMany(TeamOfficialModel,     { foreignKey: 'teamId', onDelete: 'CASCADE' });
TeamOfficialModel.belongsTo(TeamModel,   { foreignKey: 'teamId' });

LeagueModel.hasOne(AuctionLiveModel,     { foreignKey: 'leagueId', onDelete: 'CASCADE' });
AuctionLiveModel.belongsTo(LeagueModel,  { foreignKey: 'leagueId' });

LeagueModel.hasMany(AuctionChangeModel,   { foreignKey: 'leagueId', onDelete: 'CASCADE' });
AuctionChangeModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

LeagueModel.hasMany(SponsorModel,   { foreignKey: 'leagueId', onDelete: 'CASCADE' });
SponsorModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

LeagueModel.hasMany(LeagueAwardModel,   { foreignKey: 'leagueId', onDelete: 'CASCADE' });
LeagueAwardModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

LeagueModel.hasMany(LeagueCoOrganizerModel,   { foreignKey: 'leagueId', onDelete: 'CASCADE' });
LeagueCoOrganizerModel.belongsTo(LeagueModel, { foreignKey: 'leagueId' });

LeagueModel.hasOne(LeagueLedgerModel,     { foreignKey: 'leagueId', onDelete: 'CASCADE' });
LeagueLedgerModel.belongsTo(LeagueModel,  { foreignKey: 'leagueId' });

// Deleting a user account removes their co-organizer roles with it
UserModel.hasMany(LeagueCoOrganizerModel,   { foreignKey: 'userId', onDelete: 'CASCADE' });
LeagueCoOrganizerModel.belongsTo(UserModel, { foreignKey: 'userId' });

// …and their badges and streaks
UserModel.hasMany(UserBadgeModel,    { foreignKey: 'userId', onDelete: 'CASCADE' });
UserBadgeModel.belongsTo(UserModel,  { foreignKey: 'userId' });
UserModel.hasMany(UserStreakModel,   { foreignKey: 'userId', onDelete: 'CASCADE' });
UserStreakModel.belongsTo(UserModel, { foreignKey: 'userId' });

// …and their activity
UserModel.hasMany(UserActivityModel,    { foreignKey: 'userId', onDelete: 'CASCADE' });
UserActivityModel.belongsTo(UserModel,  { foreignKey: 'userId' });
UserModel.hasMany(UserActiveDayModel,   { foreignKey: 'userId', onDelete: 'CASCADE' });
UserActiveDayModel.belongsTo(UserModel, { foreignKey: 'userId' });

/** Throws if an association accessor took the name of a method every instance relies on. */
function assertNoShadowedMethods(models: { name: string; associations: Record<string, unknown> }[]): void {
  const builtIns = new Set(Object.getOwnPropertyNames(Model.prototype));
  for (const model of models) {
    for (const association of Object.values(model.associations)) {
      const accessors = (association as { accessors?: Record<string, string> }).accessors ?? {};
      for (const name of Object.values(accessors)) {
        if (builtIns.has(name)) {
          throw new Error(`Association accessor "${name}" on ${model.name} shadows Model.prototype.${name} — set an explicit modelName`);
        }
      }
    }
  }
}

assertNoShadowedMethods([
  UserModel, LeagueModel, TeamModel, PlayerModel, MatchModel, TeamOfficialModel, SponsorModel,
  LeagueAwardModel, LeagueLedgerModel, LeagueCoOrganizerModel, AuctionLiveModel, AuctionChangeModel,
  MatchScorecardModel, UserBadgeModel, UserStreakModel, UserActivityModel, UserActiveDayModel,
  ConversationModel, ConversationMemberModel, MessageModel, BroadcastModel,
]);
