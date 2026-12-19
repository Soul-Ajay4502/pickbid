'use strict';

// A team's own logo, uploaded by an organizer. Null keeps the initials crest
// every team has had so far.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('teams', 'logo_url', { type: Sequelize.TEXT, allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('teams', 'logo_url');
  },
};
