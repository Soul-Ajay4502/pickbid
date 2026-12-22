'use strict';

// Whether organizers can find this account in *Add from Accounts* (and the
// Add Player search, which reads the same list). Defaults to true, so every
// existing account stays findable exactly as before until its owner opts out.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'profile_public', {
      type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'profile_public');
  },
};
