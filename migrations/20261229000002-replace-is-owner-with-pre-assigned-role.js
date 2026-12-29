'use strict';

/**
 * A pre-assigned player's role becomes text: null is a plain icon, 'Owner' an
 * owner who also plays, anything else a role the organizer typed ("Captain").
 * It only ever labels a player with `is_icon` set, which stays the one flag
 * every pool and reset rule reads. Replaces the short-lived `is_owner`.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('players', 'pre_assigned_role', {
        type: Sequelize.STRING(24), allowNull: true, defaultValue: null,
      }, { transaction });
      await queryInterface.sequelize.query(
        `UPDATE players SET pre_assigned_role = 'Owner' WHERE is_owner`, { transaction });
      await queryInterface.removeColumn('players', 'is_owner', { transaction });
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('players', 'is_owner', {
        type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false,
      }, { transaction });
      await queryInterface.sequelize.query(
        `UPDATE players SET is_owner = true WHERE pre_assigned_role = 'Owner'`, { transaction });
      await queryInterface.removeColumn('players', 'pre_assigned_role', { transaction });
    });
  },
};
