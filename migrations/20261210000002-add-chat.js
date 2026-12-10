'use strict';

// Chat: one model for every kind of conversation, so the help desk that ships
// first and the direct and group chats that come later share tables, APIs and
// screens.
//
// - `conversations.kind` is 'support' (a user and the platform owner), 'direct'
//   (two users) or 'group'. A user has at most one support conversation, held
//   by a partial unique index, so "Contact support" is get-or-create.
// - A member is either a user (`user_id`) or the platform (`is_platform`) — the
//   owner has no `users` row, so it can't be a foreign key.
// - `messages.id` is a bigserial and is the cursor everything reads by: polls
//   ask for ids above the last one seen, and read/delivered receipts are the
//   highest id a member has read/received. A send locks its conversation row
//   before inserting, so ids within one conversation commit in order and a
//   poll can never skip a message that commits late.
// - `conversations.last_message_id` / `last_message_at` are denormalised by the
//   send, for the inbox ordering, the preview and the delivered receipt.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable('conversations', {
        id:              { type: Sequelize.STRING, primaryKey: true },
        kind:            { type: Sequelize.STRING(16), allowNull: false },
        title:           { type: Sequelize.STRING(80), allowNull: true, defaultValue: null },
        photo:           { type: Sequelize.TEXT, allowNull: true, defaultValue: null },
        created_by_id:   {
          type: Sequelize.STRING, allowNull: true, defaultValue: null,
          references: { model: 'users', key: 'id' }, onDelete: 'SET NULL',
        },
        status:          { type: Sequelize.STRING(16), allowNull: false, defaultValue: 'open' },
        last_message_id: { type: Sequelize.BIGINT, allowNull: false, defaultValue: 0 },
        last_message_at: { type: Sequelize.DATE, allowNull: true, defaultValue: null },
        created_at:      { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
        updated_at:      { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
      }, { transaction });
      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX conversations_one_support_per_user
           ON conversations (created_by_id) WHERE kind = 'support'`,
        { transaction },
      );
      await queryInterface.addIndex('conversations', ['kind', 'last_message_at'], { transaction });

      await queryInterface.createTable('conversation_members', {
        id:                { type: Sequelize.STRING, primaryKey: true },
        conversation_id:   {
          type: Sequelize.STRING, allowNull: false,
          references: { model: 'conversations', key: 'id' }, onDelete: 'CASCADE',
        },
        user_id:           {
          type: Sequelize.STRING, allowNull: true, defaultValue: null,
          references: { model: 'users', key: 'id' }, onDelete: 'CASCADE',
        },
        is_platform:       { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        role:              { type: Sequelize.STRING(16), allowNull: false, defaultValue: 'member' },
        last_read_id:      { type: Sequelize.BIGINT, allowNull: false, defaultValue: 0 },
        last_delivered_id: { type: Sequelize.BIGINT, allowNull: false, defaultValue: 0 },
        joined_at:         { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
      }, { transaction });
      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX conversation_members_user
           ON conversation_members (conversation_id, user_id) WHERE user_id IS NOT NULL`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX conversation_members_platform
           ON conversation_members (conversation_id) WHERE is_platform`,
        { transaction },
      );
      await queryInterface.addIndex('conversation_members', ['user_id'], { transaction });

      await queryInterface.createTable('messages', {
        id:                 { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
        conversation_id:    {
          type: Sequelize.STRING, allowNull: false,
          references: { model: 'conversations', key: 'id' }, onDelete: 'CASCADE',
        },
        sender_user_id:     {
          type: Sequelize.STRING, allowNull: true, defaultValue: null,
          references: { model: 'users', key: 'id' }, onDelete: 'SET NULL',
        },
        sender_is_platform: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        body:               { type: Sequelize.TEXT, allowNull: false, defaultValue: '' },
        attachment_url:     { type: Sequelize.TEXT, allowNull: true, defaultValue: null },
        // Chosen by the sending browser, so a retried send can't post twice
        client_id:          { type: Sequelize.STRING(64), allowNull: false },
        created_at:         { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
      }, { transaction });
      await queryInterface.addIndex('messages', ['conversation_id', 'client_id'], { unique: true, transaction });
      await queryInterface.addIndex('messages', ['conversation_id', 'id'], { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('messages', { transaction });
      await queryInterface.dropTable('conversation_members', { transaction });
      await queryInterface.dropTable('conversations', { transaction });
    });
  },
};
