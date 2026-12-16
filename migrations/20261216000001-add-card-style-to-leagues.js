'use strict';

// Which player-card layout a league uses. Separate from `template_id`, which is
// only the colours: any style works with any template. Every existing league
// gets the default style.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('leagues', 'card_style', {
      type: Sequelize.STRING, allowNull: false, defaultValue: 'spotlight',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('leagues', 'card_style');
  },
};
