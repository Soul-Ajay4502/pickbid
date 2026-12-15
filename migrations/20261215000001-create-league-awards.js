'use strict';

// Organizer-defined honours for a league: Winners, Runners-up, MVP, Best
// Bowler, or anything else an organizer names. The title is free text on
// purpose — every local tournament gives out its own set.
//
// `recipient_name` is always written, even when the award is linked to a team
// or card: the links are SET NULL on delete, and the honour must still read
// "Winners — Royal Strikers" after that team is removed. An empty name means
// "not announced yet", so organizers can lay the categories out in advance.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('league_awards', {
      id: { type: Sequelize.STRING, primaryKey: true },
      league_id: {
        type: Sequelize.STRING, allowNull: false,
        references: { model: 'leagues', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'CASCADE',
      },
      title:          { type: Sequelize.STRING,  allowNull: false },
      recipient_name: { type: Sequelize.STRING,  allowNull: false, defaultValue: '' },
      team_id: {
        type: Sequelize.STRING, allowNull: true, defaultValue: null,
        references: { model: 'teams', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'SET NULL',
      },
      player_id: {
        type: Sequelize.STRING, allowNull: true, defaultValue: null,
        references: { model: 'players', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'SET NULL',
      },
      details:    { type: Sequelize.STRING,  allowNull: true,  defaultValue: null },
      position:   { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE,    allowNull: true,  defaultValue: Sequelize.literal('NOW()') },
      updated_at: { type: Sequelize.DATE,    allowNull: true,  defaultValue: Sequelize.literal('NOW()') },
    });

    await queryInterface.addIndex('league_awards', ['league_id', 'position'], { name: 'league_awards_league_position_idx' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('league_awards', 'league_awards_league_position_idx');
    await queryInterface.dropTable('league_awards');
  },
};
