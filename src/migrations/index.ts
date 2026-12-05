import * as migration_20261205_104421_initial from './20261205_104421_initial';

export const migrations = [
  {
    up: migration_20261205_104421_initial.up,
    down: migration_20261205_104421_initial.down,
    name: '20261205_104421_initial'
  },
];
