'use strict';

// Structured content for messages that are drawn as a card rather than as text,
// starting with Pickbid's "you've been sold" notice. Names, price and photo are
// kept as they were at the sale, so the card still reads right after a team is
// renamed or deleted. `body` always holds the same news as text.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('messages', 'card', { type: Sequelize.JSONB, allowNull: true, defaultValue: null });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('messages', 'card');
  },
};
