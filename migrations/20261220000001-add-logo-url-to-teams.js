'use strict';

// A team's own badge, uploaded by an organizer. Empty means none, and the
// team keeps its coloured initials crest, so existing teams are unchanged.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('teams', 'logo_url', {
      type: Sequelize.TEXT, allowNull: false, defaultValue: '',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('teams', 'logo_url');
  },
};
