import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import {
  ddlGuardInstallSql,
  ddlGuardPresentSql,
  ddlGuardRemoveSql
} from '../src/kubernetes/cnpg-checkpoint';
import { postgresTools, startPostgres, type LocalPostgres } from './support/postgres';
import { toolAvailable } from './support/tools';

describe('the drop guard on a real Postgres', { skip: postgresTools ? false : 'no initdb' }, () => {
  let pg: LocalPostgres;
  let counter = 0;

  before(() => {
    pg = startPostgres();
    pg.psql('postgres', 'postgres', 'CREATE ROLE tenant LOGIN');
  });

  after(() => pg?.stop());

  function database(guarded = true): string {
    const name = `d${++counter}`;
    pg.psql('postgres', 'postgres', `CREATE DATABASE ${name} OWNER tenant`);
    if (guarded) pg.psql('postgres', name, ddlGuardInstallSql());
    return name;
  }

  const present = (db: string) => pg.psql('postgres', db, ddlGuardPresentSql());

  test('a tenant can dump a guarded database and restore it into another guarded one', () => {
    const from = database();
    const to = database();
    pg.psql('tenant', from, 'CREATE TABLE t(i int); INSERT INTO t VALUES (1), (2)');

    const plain = pg.run('pg_dump', ['-U', 'tenant', from]);
    assert.equal(plain.status, 0, plain.stderr);
    assert.doesNotMatch(plain.stdout, /EVENT TRIGGER/);

    const dump = pg.run('pg_dump', ['-U', 'tenant', '--exclude-schema=_orchard', from]);
    const args = ['-X', '-q', '-1', '-v', 'ON_ERROR_STOP=1', '-U', 'tenant', '-d', to];
    const restored = pg.run('psql', args, dump.stdout);
    assert.equal(restored.status, 0, restored.stderr);
    assert.equal(pg.psql('tenant', to, 'SELECT count(*) FROM t'), '2');
    assert.equal(present(to), 'true');
  });

  test('it still records drops, and installs and removes repeatedly', () => {
    const db = database();
    pg.psql('postgres', db, ddlGuardInstallSql());
    pg.psql('tenant', db, 'CREATE TABLE t(i int)');
    pg.psql('tenant', db, 'DROP TABLE t');
    assert.equal(
      pg.psql('postgres', db, 'SELECT objects, role FROM _orchard.checkpoints'),
      'public.t|tenant'
    );
    pg.psql('postgres', db, ddlGuardRemoveSql());
    pg.psql('postgres', db, ddlGuardRemoveSql());
    assert.equal(present(db), 'false');
    pg.psql('postgres', db, ddlGuardInstallSql());
    assert.equal(present(db), 'true');
  });

  test('objects a tenant restored under the guard schema are replaced, never trusted', () => {
    const db = database(false);
    pg.psql(
      'tenant',
      db,
      'CREATE SCHEMA _orchard; CREATE TABLE _orchard.checkpoints(id bigserial, restore_point text)'
    );
    pg.psql('postgres', db, ddlGuardInstallSql());
    assert.equal(
      pg.psql(
        'postgres',
        db,
        `SELECT DISTINCT relowner::regrole FROM pg_class WHERE relnamespace = '_orchard'::regnamespace`
      ),
      'postgres'
    );
    pg.psql('tenant', db, 'CREATE TABLE t(i int); DROP TABLE t');
    assert.equal(pg.psql('postgres', db, 'SELECT count(*) FROM _orchard.checkpoints'), '1');
  });
});

const upgradable = postgresTools && toolAvailable('pg_upgrade', ['--version']);

test('pg_upgrade works on a guarded database', { skip: !upgradable }, () => {
  const root = mkdtempSync(join(tmpdir(), 'opu-'));
  const bin = dirname(
    execFileSync('bash', ['-c', 'readlink -f "$(command -v pg_upgrade)"'], {
      encoding: 'utf8'
    }).trim()
  );
  const run = (tool: string, args: string[]) =>
    execFileSync(tool, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const serve = (dir: string, fn: () => void) => {
    const log = join(root, `${dir}.log`);
    const options = `-k ${root} -c listen_addresses=''`;
    execFileSync('pg_ctl', ['-D', join(root, dir), '-l', log, '-o', options, '-w', 'start'], {
      stdio: 'ignore'
    });
    try {
      fn();
    } finally {
      execFileSync('pg_ctl', ['-D', join(root, dir), '-w', 'stop'], { stdio: 'ignore' });
    }
  };
  const psql = (sql: string) =>
    run('psql', ['-X', '-qAt', '-h', root, '-U', 'postgres', '-c', sql]).trim();
  try {
    for (const dir of ['old', 'new']) {
      run('initdb', ['-D', join(root, dir), '-U', 'postgres', '--auth=trust', '--no-sync']);
    }
    serve('old', () => {
      psql(ddlGuardInstallSql());
      psql('CREATE TABLE t(i int); DROP TABLE t; CREATE TABLE kept(i int)');
    });
    const dirs = ['-d', join(root, 'old'), '-D', join(root, 'new')];
    run('pg_upgrade', ['-b', bin, '-B', bin, ...dirs, '-U', 'postgres', '-s', root]);
    serve('new', () => {
      assert.equal(psql("SELECT to_regclass('public.kept')"), 'kept');
      psql(ddlGuardInstallSql());
      assert.equal(psql(ddlGuardPresentSql()), 'true');
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
