import * as migration_20261205_104421_initial from './20261205_104421_initial';
import * as migration_20261205_111436_storage_fields from './20261205_111436_storage_fields';

export const migrations = [
  {
    up: migration_20261205_104421_initial.up,
    down: migration_20261205_104421_initial.down,
    name: '20261205_104421_initial',
  },
  {
    up: migration_20261205_111436_storage_fields.up,
    down: migration_20261205_111436_storage_fields.down,
    name: '20261205_111436_storage_fields'
  },
];
