'use strict';

// Which participation-certificate design a league hands out. Separate from
// `template_id`, which still supplies the accent colour. Every existing league
// gets the original design, so certificates already downloaded stay identical.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('leagues', 'certificate_style', {
      type: Sequelize.STRING, allowNull: false, defaultValue: 'classic',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('leagues', 'certificate_style');
  },
};
