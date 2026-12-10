'use strict';

// Whether a card's linked account has shared its identity proof with this
// league's organizers. The proof lives on the *user*, so linking any card to an
// account used to put that account's ID document on the league's register —
// and an organizer could link any account just by typing its email. From now on
// only a card the player registered themselves shares it.
//
// Existing cards are backfilled as shared: which of them were self-registered
// was never recorded, and switching them all off would blank every organizer's
// register overnight. New cards start unshared unless the player signs up.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('players', 'id_proof_shared', {
        type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false,
      }, { transaction });
      await queryInterface.sequelize.query(
        'UPDATE players SET id_proof_shared = true WHERE user_id IS NOT NULL',
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('players', 'id_proof_shared');
  },
};
