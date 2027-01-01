import * as migration_20261205_104421_initial from './20261205_104421_initial';
import * as migration_20261205_111436_storage_fields from './20261205_111436_storage_fields';
import * as migration_20261205_214908_hide_testimonials from './20261205_214908_hide_testimonials';
import * as migration_20261227_093330_interactive_block from './20261227_093330_interactive_block';
import * as migration_20261227_174311_project_hero from './20261227_174311_project_hero';
import * as migration_20270101_171934_private_finance from './20270101_171934_private_finance';

export const migrations = [
  {
    up: migration_20261205_104421_initial.up,
    down: migration_20261205_104421_initial.down,
    name: '20261205_104421_initial',
  },
  {
    up: migration_20261205_111436_storage_fields.up,
    down: migration_20261205_111436_storage_fields.down,
    name: '20261205_111436_storage_fields',
  },
  {
    up: migration_20261205_214908_hide_testimonials.up,
    down: migration_20261205_214908_hide_testimonials.down,
    name: '20261205_214908_hide_testimonials',
  },
  {
    up: migration_20261227_093330_interactive_block.up,
    down: migration_20261227_093330_interactive_block.down,
    name: '20261227_093330_interactive_block',
  },
  {
    up: migration_20261227_174311_project_hero.up,
    down: migration_20261227_174311_project_hero.down,
    name: '20261227_174311_project_hero',
  },
  {
    up: migration_20270101_171934_private_finance.up,
    down: migration_20270101_171934_private_finance.down,
    name: '20270101_171934_private_finance'
  },
];
