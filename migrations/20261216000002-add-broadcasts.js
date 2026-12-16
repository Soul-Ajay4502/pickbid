'use strict';

// The "Pickbid" conversation and the announcements sent through it.
//
// - `conversations.kind` gains 'updates': the one-way thread each account gets
//   from the platform, holding announcements and auction notices. Like support,
//   a user has at most one, held by a partial unique index so creating it is
//   race-safe.
// - `broadcasts` is the owner's history of announcements. Its id is the key the
//   sending browser chose, so a retried send can't announce twice; each copy in
//   `messages` carries the same key as its `client_id`.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX conversations_one_updates_per_user
           ON conversations (created_by_id) WHERE kind = 'updates'`,
        { transaction },
      );
      await queryInterface.createTable('broadcasts', {
        id:              { type: Sequelize.STRING(64), primaryKey: true },
        body:            { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
        attachment_url:  { type: Sequelize.TEXT, allowNull: true, defaultValue: null },
        recipient_count: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        created_at:      { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
      }, { transaction });
      await queryInterface.addIndex('broadcasts', ['created_at'], { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('broadcasts', { transaction });
      await queryInterface.sequelize.query('DROP INDEX conversations_one_updates_per_user', { transaction });
    });
  },
};
