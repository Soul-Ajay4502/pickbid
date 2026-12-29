'use strict';

/**
 * An owner who also plays: pre-assigned to their team like an icon, so it is
 * only ever set alongside `is_icon`, which every pool and reset rule reads.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('players', 'is_owner', {
      type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('players', 'is_owner');
  },
};
