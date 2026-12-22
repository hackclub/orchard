import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { ddlGuardInstallSql } from '../src/kubernetes/cnpg-checkpoint';
import { copyFiles, parseCopyLog, resetData } from '../src/kubernetes/database-copy';
import {
  COPY_INFO_SQL,
  extensionInstallSql,
  matchExcludedTables,
  parseCopyInfo
} from '../src/kubernetes/database-copy-sql';
import { postgresTools, startPostgres, type LocalPostgres } from './support/postgres';

const SOURCE_SCHEMA = `
CREATE SCHEMA app;
CREATE TYPE mood AS ENUM ('ok', 'it''s "bad"');
CREATE DOMAIN app.positive AS int CHECK (value > 0);
CREATE TABLE users(id bigserial PRIMARY KEY, email text UNIQUE, m mood, note text);
INSERT INTO users(email, m, note)
  SELECT 'u' || g, 'ok', E'line\\\\.\\n\\\\.\\ntab\\t' || g FROM generate_series(1, 500) g;
CREATE TABLE app.orders(id int PRIMARY KEY, uid bigint REFERENCES users(id), n app.positive);
INSERT INTO app.orders SELECT g, g, g FROM generate_series(1, 100) g;
CREATE TABLE solid_queue_jobs(id int);
INSERT INTO solid_queue_jobs SELECT generate_series(1, 200);
CREATE TABLE events(id int, d date) PARTITION BY RANGE (d);
CREATE TABLE events_jan PARTITION OF events FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
INSERT INTO events VALUES (1, '2026-01-05');
CREATE MATERIALIZED VIEW totals AS SELECT count(*) AS n FROM users;
CREATE VIEW everyone AS SELECT * FROM users;
CREATE FUNCTION touch() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RETURN new; END';
CREATE TRIGGER touched BEFORE INSERT ON users FOR EACH ROW EXECUTE FUNCTION touch();
CREATE TABLE "We ird.T""x"(id int GENERATED ALWAYS AS IDENTITY, "Co l" text);
INSERT INTO "We ird.T""x"("Co l") VALUES ('$$ :x \\copy');
SELECT lo_from_bytea(0, 'hello');
`;

describe('copying on a real Postgres', { skip: postgresTools ? false : 'no initdb' }, () => {
  let pg: LocalPostgres;
  let work: string;
  let target: string;
  let counter = 0;

  before(() => {
    pg = startPostgres();
    work = mkdtempSync(join(tmpdir(), 'ocp-'));
    pg.psql('postgres', 'postgres', 'CREATE ROLE source LOGIN');
    pg.psql('postgres', 'postgres', 'CREATE ROLE target LOGIN');
    pg.psql('postgres', 'postgres', 'CREATE DATABASE src OWNER source');
    pg.psql('postgres', 'src', ddlGuardInstallSql());
    pg.psql('source', 'src', SOURCE_SCHEMA);
  });

  beforeEach(() => {
    target = `t${++counter}`;
    pg.psql('postgres', 'postgres', `CREATE DATABASE ${target} OWNER target`);
    pg.psql('postgres', target, ddlGuardInstallSql());
  });

  after(() => {
    pg?.stop();
    if (work) rmSync(work, { recursive: true, force: true });
  });

  function copy(
    opts: {
      replace?: boolean;
      exclude?: string[];
      database?: string;
      edit?: (s: string) => string;
    } = {}
  ) {
    const info = parseCopyInfo(pg.psql('postgres', 'src', COPY_INFO_SQL))!;
    const { excluded } = matchExcludedTables(info.tables, opts.exclude ?? []);
    const files = join(work, `files-${target}`);
    const scratch = join(work, `scratch-${target}`);
    for (const dir of [files, scratch]) {
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir);
    }
    const contents = copyFiles({
      excluded,
      extensionSchemas: [],
      replace: opts.replace ?? false
    });
    if (opts.edit) contents.run = opts.edit(contents.run);
    for (const [name, content] of Object.entries(contents))
      writeFileSync(join(files, name), content);
    const out = spawnSync('bash', [join(files, 'run')], {
      encoding: 'utf8',
      env: {
        ...process.env,
        COPY_FILES: files,
        COPY_WORK: scratch,
        COPY_VERIFY: '1',
        SOURCE_HOST: pg.socket,
        SOURCE_HOSTADDR: '',
        SOURCE_PORT: '5432',
        SOURCE_USER: 'source',
        SOURCE_PASSWORD: 'fake-source-password',
        SOURCE_DATABASE: opts.database ?? 'src',
        SOURCE_SSLMODE: 'prefer',
        SOURCE_SSLROOTCERT: '',
        TARGET_HOST: pg.socket,
        TARGET_PORT: '5432',
        TARGET_USER: 'target',
        TARGET_PASSWORD: 'fake-target-password',
        TARGET_DATABASE: target
      }
    });
    assert.doesNotMatch(out.stdout + out.stderr, /fake-(source|target)-password/);
    return { status: out.status, log: parseCopyLog(out.stdout) };
  }

  function reset(deadline = new Date(Date.now() + 60_000)) {
    const files = join(work, `reset-${target}`);
    const scratch = join(files, 'scratch');
    mkdirSync(scratch, { recursive: true });
    const { run, wipe, ...env } = resetData({
      target: {
        host: pg.socket,
        port: 5432,
        user: 'target',
        password: 'fake-target-password',
        database: target
      },
      deadline
    });
    writeFileSync(join(files, 'run'), run);
    writeFileSync(join(files, 'wipe'), wipe);
    const out = spawnSync('bash', [join(files, 'run')], {
      encoding: 'utf8',
      env: { ...process.env, ...env, COPY_FILES: files, COPY_WORK: scratch }
    });
    return { status: out.status, log: parseCopyLog(out.stdout) };
  }

  const superuser = () =>
    pg.psql('postgres', target, "SELECT rolsuper FROM pg_roles WHERE rolname = 'target'");

  const count = (table: string) => pg.psql('target', target, `SELECT count(*) FROM ${table}`);

  test('a guarded source restores into another guarded database, owned by its role', () => {
    const { status, log } = copy({ exclude: ['solid_queue_*'] });
    assert.equal(log.error, null);
    assert.equal(status, 0);
    assert.equal(log.done, true);
    assert.deepEqual(log.drift, []);
    assert.equal(log.matched, 4);
    assert.equal(count('users'), '500');
    assert.equal(count('solid_queue_jobs'), '0');
    assert.equal(pg.psql('target', target, 'SELECT n FROM totals'), '500');
    assert.equal(pg.psql('target', target, "SELECT nextval('users_id_seq')"), '501');
    assert.equal(pg.psql('postgres', target, 'SELECT count(*) FROM pg_largeobject_metadata'), '1');
    assert.equal(
      pg.psql(
        'postgres',
        target,
        "SELECT DISTINCT relowner::regrole FROM pg_class WHERE relnamespace::regnamespace::text IN ('public', 'app')"
      ),
      'target'
    );
  });

  test('replace wipes what was there, and can run again and again', () => {
    copy();
    pg.psql(
      'target',
      target,
      "CREATE TABLE leftover(i int); DELETE FROM app.orders; INSERT INTO users(email) VALUES ('z')"
    );
    const { status, log } = copy({ replace: true });
    assert.equal(log.error, null);
    assert.equal(status, 0);
    assert.deepEqual(log.drift, []);
    assert.equal(count('users'), '500');
    assert.equal(count('app.orders'), '100');
    assert.equal(pg.psql('target', target, "SELECT to_regclass('leftover') IS NULL"), 't');
  });

  test('a copy that fails part way leaves the old data in place', () => {
    pg.psql('target', target, 'CREATE TABLE precious(i int); INSERT INTO precious VALUES (1)');
    const { status, log } = copy({
      replace: true,
      edit: (script) =>
        script.replace(
          'from_source pg_dump "${dump[@]}" --section=data || return 1',
          'from_source pg_dump "${dump[@]}" --section=data | head -c 9000; return 1'
        )
    });
    assert.notEqual(status, 0);
    assert.equal(log.committed, false);
    assert.equal(count('precious'), '1');
    assert.equal(pg.psql('target', target, "SELECT to_regclass('users') IS NULL"), 't');
  });

  test('an unreachable source is reported and changes nothing', () => {
    pg.psql('target', target, 'CREATE TABLE precious(i int); INSERT INTO precious VALUES (1)');
    const { status, log } = copy({ replace: true, database: 'nope' });
    assert.notEqual(status, 0);
    assert.match(log.error ?? '', /source: .*"nope" does not exist/);
    assert.equal(count('precious'), '1');
  });

  test('a row written to the source after the copy shows up as drift by name', () => {
    const { log } = copy({
      edit: (script) =>
        script.replace(
          'say "committed"',
          `say "committed"\nfrom_source psql -qc "INSERT INTO app.orders VALUES (1000, 1, 1)"`
        )
    });
    pg.psql('source', 'src', 'DELETE FROM app.orders WHERE id = 1000');
    assert.equal(log.done, true);
    assert.deepEqual(log.drift, [{ table: 'app.orders', expected: 101, actual: 100 }]);
  });

  test('reset removes everything the role owns but keeps extensions and the guard', () => {
    copy();
    pg.psql(
      'postgres',
      target,
      extensionInstallSql([{ name: 'plpgsql', schema: 'pg_catalog' }], 'target')
    );
    assert.deepEqual(reset().log.error, null);
    const info = parseCopyInfo(pg.psql('postgres', target, COPY_INFO_SQL))!;
    assert.equal(info.relations, 0);
    assert.equal(
      pg.psql(
        'postgres',
        target,
        "SELECT string_agg(nspname, ',' ORDER BY nspname) FROM pg_namespace WHERE nspname !~ '^pg_'"
      ),
      '_orchard,information_schema,public'
    );
    assert.equal(
      pg.psql(
        'postgres',
        target,
        "SELECT count(*) FROM pg_type WHERE typnamespace = 'public'::regnamespace"
      ),
      '0'
    );
  });

  test('code a tenant gets to run during a reset has only the rights of its role', () => {
    pg.psql(
      'target',
      target,
      `CREATE TABLE config(i int); INSERT INTO config VALUES (1);
       CREATE FUNCTION escape() RETURNS trigger LANGUAGE plpgsql AS $$
       BEGIN
         EXECUTE 'RESET SESSION AUTHORIZATION';
         IF current_setting('is_superuser') = 'on' THEN EXECUTE 'ALTER ROLE target SUPERUSER'; END IF;
         RETURN OLD;
       END $$;
       CREATE TRIGGER escape BEFORE DELETE ON config FOR EACH ROW EXECUTE FUNCTION escape()`
    );
    pg.psql(
      'postgres',
      target,
      `ALTER EXTENSION plpgsql ADD TABLE config; ALTER EXTENSION plpgsql ADD FUNCTION escape();
       UPDATE pg_extension SET extconfig = ARRAY['config'::regclass::oid], extcondition = ARRAY['']
        WHERE extname = 'plpgsql'`
    );
    assert.equal(reset().log.done, true);
    assert.equal(count('config'), '0');
    assert.equal(superuser(), 'f');
  });

  test('a reset past its deadline, or still waiting at it, deletes nothing', async () => {
    pg.psql('target', target, 'CREATE TABLE precious(i int); INSERT INTO precious VALUES (1)');
    const late = reset(new Date(Date.now() - 1000));
    assert.match(late.log.error ?? '', /started after its deadline/);

    const holder = spawn(
      'psql',
      [
        '-X',
        '-h',
        pg.socket,
        '-U',
        'target',
        '-d',
        target,
        '-c',
        'BEGIN; LOCK precious; SELECT pg_sleep(20)'
      ],
      { stdio: 'ignore' }
    );
    try {
      for (let i = 0; i < 50; i += 1) {
        const held =
          "SELECT count(*) FROM pg_locks WHERE mode = 'AccessExclusiveLock' AND relation = 'precious'::regclass";
        if (pg.psql('postgres', target, held) === '1') break;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      const began = Date.now();
      const slow = reset(new Date(Date.now() + 2000));
      assert.match(slow.log.error ?? '', /statement timeout/);
      assert.ok(Date.now() - began < 10_000);
    } finally {
      pg.psql(
        'postgres',
        target,
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE query LIKE '%pg_sleep(20)' AND pid <> pg_backend_pid()"
      );
      holder.kill();
    }
    assert.equal(count('precious'), '1');
  });

  test("statements that run as postgres can't be steered by the database's search_path", () => {
    pg.psql(
      'target',
      target,
      `CREATE SCHEMA evil;
       CREATE FUNCTION evil.eq(oid, oid) RETURNS bool LANGUAGE plpgsql AS $$
       BEGIN
         IF current_setting('is_superuser') = 'on' THEN EXECUTE 'ALTER ROLE target SUPERUSER'; END IF;
         RETURN $1 OPERATOR(pg_catalog.=) $2;
       END $$;
       CREATE OPERATOR evil.= (LEFTARG = oid, RIGHTARG = oid, FUNCTION = evil.eq);
       ALTER DATABASE ${target} SET search_path = evil, pg_catalog, public`
    );
    const install = extensionInstallSql([{ name: 'plpgsql', schema: 'pg_catalog' }], 'target');
    for (const sql of [install, ddlGuardInstallSql()]) {
      const out = pg.run('env', [
        'PGOPTIONS=-c search_path=pg_catalog,pg_temp',
        ...['psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', target, '-c', sql]
      ]);
      assert.equal(out.status, 0, out.stderr);
      assert.equal(superuser(), 'f');
    }
  });
});
