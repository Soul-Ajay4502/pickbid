'use strict';

// Tournament Hub: every league gets a public address at /tournaments/{slug},
// plus the optional details its hub page shows (all nullable — a league that
// never fills them in just shows less), and matches gain an optional stage so
// a final can crown a champion.
//
// The slug is backfilled here from each league's name, oldest league first, so
// the league that was there first keeps the plain slug when two share a name.
// `slugify` must stay in step with `slugify` in src/lib/tournament.ts — it is
// copied rather than imported because migrations run as plain Node.

function slugify(text, maxLength = 60) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

const HUB_COLUMNS = (Sequelize) => ({
  short_name:          { type: Sequelize.STRING(40),  allowNull: true, defaultValue: null },
  season:              { type: Sequelize.STRING(60),  allowNull: true, defaultValue: null },
  description:         { type: Sequelize.TEXT,        allowNull: true, defaultValue: null },
  venue:               { type: Sequelize.STRING(160), allowNull: true, defaultValue: null },
  start_date:          { type: Sequelize.DATEONLY,    allowNull: true, defaultValue: null },
  end_date:            { type: Sequelize.DATEONLY,    allowNull: true, defaultValue: null },
  auction_at:          { type: Sequelize.DATE,        allowNull: true, defaultValue: null },
  overs:               { type: Sequelize.INTEGER,     allowNull: true, defaultValue: null },
  ball_type:           { type: Sequelize.STRING(40),  allowNull: true, defaultValue: null },
  cover_url:           { type: Sequelize.TEXT,        allowNull: true, defaultValue: null },
  hub_hidden_sections: { type: Sequelize.JSONB,       allowNull: true, defaultValue: null },
});

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('leagues', 'slug', {
        type: Sequelize.STRING(80), allowNull: true, defaultValue: null,
      }, { transaction });
      for (const [column, spec] of Object.entries(HUB_COLUMNS(Sequelize))) {
        await queryInterface.addColumn('leagues', column, spec, { transaction });
      }
      await queryInterface.addColumn('matches', 'stage', {
        type: Sequelize.STRING(20), allowNull: true, defaultValue: null,
      }, { transaction });

      const [rows] = await queryInterface.sequelize.query(
        'SELECT id, name FROM leagues ORDER BY created_at ASC NULLS LAST, id ASC',
        { transaction },
      );
      const taken = new Set();
      const ids = [];
      const slugs = [];
      for (const row of rows) {
        const base = slugify(row.name) || 'tournament';
        let slug = base;
        for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
        taken.add(slug);
        ids.push(row.id);
        slugs.push(slug);
      }
      if (ids.length > 0) {
        await queryInterface.sequelize.query(
          `UPDATE leagues AS l SET slug = v.slug
             FROM unnest(ARRAY[:ids]::text[], ARRAY[:slugs]::text[]) AS v(id, slug)
            WHERE l.id = v.id`,
          { replacements: { ids, slugs }, transaction },
        );
      }

      await queryInterface.changeColumn('leagues', 'slug', {
        type: Sequelize.STRING(80), allowNull: false,
      }, { transaction });
      // The app always writes a slug made from the name. This default only
      // catches inserts from code deployed before this migration — so the
      // migration can run ahead of the deploy without league creation failing
      // on NOT NULL in between. Such a league gets a random address its
      // organizers can rename on the Tournament Hub screen.
      await queryInterface.sequelize.query(`
        ALTER TABLE leagues ALTER COLUMN slug
          SET DEFAULT ('tournament-' || substr(md5(random()::text || clock_timestamp()::text), 1, 8))
      `, { transaction });
      await queryInterface.addConstraint('leagues', {
        fields: ['slug'], type: 'unique', name: 'leagues_slug_key', transaction,
      });
      await queryInterface.sequelize.query(`
        ALTER TABLE leagues ADD CONSTRAINT leagues_overs_range CHECK (overs IS NULL OR (overs >= 1 AND overs <= 100))
      `, { transaction });
      await queryInterface.sequelize.query(`
        ALTER TABLE leagues ADD CONSTRAINT leagues_hub_dates CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date)
      `, { transaction });
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeConstraint('leagues', 'leagues_hub_dates', { transaction });
      await queryInterface.removeConstraint('leagues', 'leagues_overs_range', { transaction });
      await queryInterface.removeConstraint('leagues', 'leagues_slug_key', { transaction });
      await queryInterface.removeColumn('matches', 'stage', { transaction });
      for (const column of Object.keys(HUB_COLUMNS(Sequelize))) {
        await queryInterface.removeColumn('leagues', column, { transaction });
      }
      await queryInterface.removeColumn('leagues', 'slug', { transaction });
    });
  },
};
