'use strict';

/**
 * What accounts do on Pickbid, and on which days they were here.
 *
 * - `user_activity` is the append-only log: one row per thing a person did
 *   (created a league, sold a player). It is keyed and indexed by the account,
 *   so the owner console reads it across everyone today and a "my activity"
 *   screen can read one person's rows later from the same table. Every row is
 *   therefore something its own user may see: nothing private to the owner
 *   belongs here. League and subject *names* are stored as they were, so a line
 *   stays readable after the league or the player is gone.
 *
 * - `user_active_days` has one row per account per calendar day (India time),
 *   however much they did. DAU, WAU and MAU count distinct accounts in it. It is
 *   separate from the log because most active people only look around, which
 *   logs nothing, and because counting days stays cheap as the log grows.
 *
 * Both cascade with the account: deleting it deletes its trail.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const userId = {
      type: Sequelize.STRING, allowNull: false,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE', onDelete: 'CASCADE',
    };

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('user_activity', {
        id:          { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
        user_id:     userId,
        // A key of `ACTIVITY_ACTIONS`, e.g. 'league.created'
        action:      { type: Sequelize.STRING(48), allowNull: false },
        league_id: {
          type: Sequelize.STRING, allowNull: true, defaultValue: null,
          references: { model: 'leagues', key: 'id' },
          onUpdate: 'CASCADE', onDelete: 'SET NULL',
        },
        league_name: { type: Sequelize.STRING, allowNull: true, defaultValue: null },
        // What was acted on, by name: a player, a team, "12 players"
        subject:     { type: Sequelize.STRING, allowNull: true, defaultValue: null },
        created_at:  { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('NOW()') },
      }, { transaction });
      // One person's log, newest first
      await queryInterface.addIndex('user_activity', ['user_id', 'id'], {
        name: 'user_activity_user_idx', transaction,
      });
      // So deleting a league finds the rows to unlink without a full scan
      await queryInterface.addIndex('user_activity', ['league_id'], {
        name: 'user_activity_league_idx', transaction,
      });

      await queryInterface.createTable('user_active_days', {
        user_id:       { ...userId, primaryKey: true },
        day:           { type: Sequelize.DATEONLY, allowNull: false, primaryKey: true },
        first_seen_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('NOW()') },
        last_seen_at:  { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('NOW()') },
      }, { transaction });
      // Everyone active in a range of days
      await queryInterface.addIndex('user_active_days', ['day', 'user_id'], {
        name: 'user_active_days_day_idx', transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('user_active_days', { transaction });
      await queryInterface.dropTable('user_activity', { transaction });
    });
  },
};
