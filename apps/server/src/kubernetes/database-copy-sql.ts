import { DDL_GUARD_SCHEMA, DDL_GUARD_TRIGGER } from './cnpg-checkpoint';

export interface CopyTable {
  id: string;
  schema: string;
  name: string;
  bytes: number;
  parent: string | null;
}

export interface CopyExtension {
  name: string;
  schema: string;
}

export interface CopyDatabaseInfo {
  major: number;
  sizeBytes: number;
  relations: number;
  extensions: CopyExtension[];
  eventTriggers: string[];
  tables: CopyTable[];
}

function literal(value: string): string {
  const quoted = value.replace(/'/g, "''");
  return quoted.includes('\\') ? `E'${quoted.replace(/\\/g, '\\\\')}'` : `'${quoted}'`;
}

export function identifier(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

const USER_SCHEMA = `n.nspname !~ '^pg_' AND n.nspname NOT IN ('information_schema', '${DDL_GUARD_SCHEMA}')`;

function notExtensionMember(catalog: string, oid: string): string {
  return `NOT EXISTS (SELECT 1 FROM pg_catalog.pg_depend d WHERE d.classid = 'pg_catalog.${catalog}'::pg_catalog.regclass AND d.objid = ${oid} AND d.deptype = 'e')`;
}

export const COPY_INFO_SQL = `
SELECT json_build_object(
  'version', current_setting('server_version_num')::int,
  'sizeBytes', pg_catalog.pg_database_size(current_database()),
  'relations', (
    SELECT count(*) FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f') AND c.relpersistence <> 't'
       AND ${USER_SCHEMA} AND ${notExtensionMember('pg_class', 'c.oid')}
  ),
  'extensions', (
    SELECT coalesce(json_agg(json_build_object('name', e.extname, 'schema', n.nspname) ORDER BY e.extname), '[]'::json)
      FROM pg_catalog.pg_extension e
      JOIN pg_catalog.pg_namespace n ON n.oid = e.extnamespace
     WHERE e.extname <> 'plpgsql'
  ),
  'eventTriggers', (
    SELECT coalesce(json_agg(t.evtname ORDER BY t.evtname), '[]'::json)
      FROM pg_catalog.pg_event_trigger t
     WHERE t.evtname <> '${DDL_GUARD_TRIGGER}' AND ${notExtensionMember('pg_event_trigger', 't.oid')}
  ),
  'tables', (
    SELECT coalesce(json_agg(json_build_object(
             'id', c.oid::text, 'schema', n.nspname, 'name', c.relname,
             'bytes', pg_catalog.pg_total_relation_size(c.oid),
             'parent', (
               SELECT p.oid::text FROM pg_catalog.pg_inherits i
                 JOIN pg_catalog.pg_class p ON p.oid = i.inhparent
                WHERE i.inhrelid = c.oid AND p.relkind = 'p'
             )) ORDER BY n.nspname, c.relname), '[]'::json)
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relkind IN ('r', 'p') AND c.relpersistence <> 't'
       AND ${USER_SCHEMA} AND ${notExtensionMember('pg_class', 'c.oid')}
  )
)::text;`.trim();

function names(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export function parseCopyInfo(raw: unknown): CopyDatabaseInfo | null {
  let info: any = raw;
  if (typeof raw === 'string') {
    const line = raw.split('\n').find((l) => l.trim().startsWith('{'));
    if (!line) return null;
    try {
      info = JSON.parse(line);
    } catch {
      return null;
    }
  }
  const version = Number(info?.version);
  if (!Number.isInteger(version) || version <= 0) return null;
  const named = (list: unknown): any[] =>
    (Array.isArray(list) ? list : []).filter(
      (e) => typeof e?.name === 'string' && typeof e?.schema === 'string'
    );
  return {
    major: Math.floor(version / 10000),
    sizeBytes: Number(info.sizeBytes) || 0,
    relations: Number(info.relations) || 0,
    extensions: named(info.extensions).map((e) => ({ name: e.name, schema: e.schema })),
    eventTriggers: names(info.eventTriggers),
    tables: named(info.tables).map((t) => ({
      id: String(t.id),
      schema: t.schema,
      name: t.name,
      bytes: Number(t.bytes) || 0,
      parent: t.parent == null ? null : String(t.parent)
    }))
  };
}

type GlobToken = { any: 'one' | 'many' } | { char: string };

function patternParts(pattern: string): GlobToken[][] | null {
  const parts: GlobToken[][] = [[]];
  let quoted = false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    let token: GlobToken = { char: quoted ? ch : ch.toLowerCase() };
    if (ch === '"') {
      if (!quoted || pattern[i + 1] !== '"') {
        quoted = !quoted;
        continue;
      }
      i++;
    } else if (!quoted && ch === '.') {
      parts.push([]);
      continue;
    } else if (!quoted && ch === '*') {
      token = { any: 'many' };
    } else if (!quoted && ch === '?') {
      token = { any: 'one' };
    }
    parts[parts.length - 1].push(token);
  }
  if (quoted || parts.length > 2 || parts.some((p) => !p.length)) return null;
  return parts;
}

function globMatches(tokens: GlobToken[], text: string): boolean {
  let t = 0;
  let i = 0;
  let star = -1;
  let resume = 0;
  while (i < text.length) {
    const token = tokens[t];
    if (token && 'any' in token && token.any === 'many') {
      star = t++;
      resume = i;
    } else if (token && ('any' in token || token.char === text[i])) {
      t++;
      i++;
    } else if (star >= 0) {
      t = star + 1;
      i = ++resume;
    } else {
      return false;
    }
  }
  return tokens.slice(t).every((token) => 'any' in token && token.any === 'many');
}

export function matchExcludedTables(
  tables: CopyTable[],
  patterns: string[]
): { excluded: CopyTable[]; invalid: string[]; unmatched: string[] } {
  const ids = new Set<string>();
  const invalid: string[] = [];
  const unmatched: string[] = [];
  for (const pattern of patterns) {
    const parts = patternParts(pattern);
    if (!parts) {
      invalid.push(pattern);
      continue;
    }
    const table = parts[parts.length - 1];
    const schema = parts.length === 2 ? parts[0] : null;
    const hits = tables.filter(
      (t) => globMatches(table, t.name) && (!schema || globMatches(schema, t.schema))
    );
    if (!hits.length) unmatched.push(pattern);
    for (const hit of hits) ids.add(hit.id);
  }
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of tables) {
      if (t.parent && ids.has(t.parent) && !ids.has(t.id)) {
        ids.add(t.id);
        grew = true;
      }
    }
  }
  return { excluded: tables.filter((t) => ids.has(t.id)), invalid, unmatched };
}

export function qualified(table: { schema: string; name: string }): string {
  return `${identifier(table.schema)}.${identifier(table.name)}`;
}

export function extensionInstallSql(extensions: CopyExtension[], owner: string): string {
  const statements = extensions.flatMap((e) => [
    ...(e.schema === 'public' || e.schema.startsWith('pg_')
      ? []
      : [
          `CREATE SCHEMA IF NOT EXISTS ${identifier(e.schema)} AUTHORIZATION ${identifier(owner)};`
        ]),
    `CREATE EXTENSION IF NOT EXISTS ${identifier(e.name)} SCHEMA ${identifier(e.schema)} CASCADE;`
  ]);
  return `
${statements.join('\n')}
DO $grant$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT n.nspname, c.relname, c.relkind
      FROM pg_catalog.pg_extension e
      CROSS JOIN LATERAL pg_catalog.unnest(e.extconfig) AS config(rel)
      JOIN pg_catalog.pg_class c ON c.oid = config.rel
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
     WHERE c.relkind IN ('r', 'S') AND e.extname IN ('postgis', 'postgis_topology')
  LOOP
    EXECUTE pg_catalog.format(
      CASE WHEN r.relkind = 'S'
        THEN 'GRANT USAGE, SELECT, UPDATE ON SEQUENCE %I.%I TO %I'
        ELSE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I.%I TO %I' END,
      r.nspname, r.relname, ${literal(owner)});
  END LOOP;
END
$grant$;`.trim();
}

const KEPT_SCHEMA = `(
  n.nspname = 'public'
  OR ${notExtensionMember('pg_namespace', 'n.oid').replace(/^NOT /, '')}
  OR EXISTS (SELECT 1 FROM pg_catalog.pg_extension e WHERE e.extnamespace = n.oid)
)`;

function wipeStatements(
  catalog: string,
  alias: string,
  namespace: string,
  owner: string,
  statement: string,
  where = 'true',
  step = '2'
): string {
  return `
  SELECT ${step}, ${statement}
    FROM pg_catalog.${catalog} ${alias}
    JOIN pg_catalog.pg_namespace n ON n.oid = ${alias}.${namespace}
   WHERE ${where} AND ${USER_SCHEMA} AND ${KEPT_SCHEMA}
     AND pg_catalog.pg_has_role(${alias}.${owner}, 'USAGE')
     AND ${notExtensionMember(catalog, `${alias}.oid`)}`;
}

export const WIPE_SQL = `
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL lock_timeout = '30s';
SET LOCAL client_min_messages = warning;
DO $wipe$
DECLARE
  statements text[];
  statement text;
BEGIN
  SELECT array_agg(s.sql ORDER BY s.step) INTO statements FROM (
  SELECT 1 AS step, format('DROP SCHEMA IF EXISTS %I CASCADE', n.nspname) AS sql
    FROM pg_catalog.pg_namespace n
   WHERE ${USER_SCHEMA} AND NOT ${KEPT_SCHEMA}
     AND pg_catalog.pg_has_role(n.nspowner, 'USAGE')
  UNION ALL${[
    wipeStatements(
      'pg_class',
      'c',
      'relnamespace',
      'relowner',
      `format('DROP %s IF EXISTS %I.%I CASCADE', CASE c.relkind WHEN 'v' THEN 'VIEW' WHEN 'm' THEN 'MATERIALIZED VIEW' WHEN 'S' THEN 'SEQUENCE' WHEN 'f' THEN 'FOREIGN TABLE' ELSE 'TABLE' END, n.nspname, c.relname)`,
      `c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f')`,
      `CASE WHEN c.relkind = 'S' THEN 3 ELSE 2 END`
    ),
    wipeStatements(
      'pg_proc',
      'p',
      'pronamespace',
      'proowner',
      `format('DROP ROUTINE IF EXISTS %I.%I(%s) CASCADE', n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid))`
    ),
    wipeStatements(
      'pg_type',
      't',
      'typnamespace',
      'typowner',
      `format('DROP TYPE IF EXISTS %I.%I CASCADE', n.nspname, t.typname)`,
      `(t.typtype IN ('d', 'e', 'r') OR (t.typtype = 'c' AND EXISTS (SELECT 1 FROM pg_catalog.pg_class k WHERE k.oid = t.typrelid AND k.relkind = 'c')))`
    ),
    wipeStatements(
      'pg_collation',
      'l',
      'collnamespace',
      'collowner',
      `format('DROP COLLATION IF EXISTS %I.%I CASCADE', n.nspname, l.collname)`
    ),
    wipeStatements(
      'pg_ts_config',
      'g',
      'cfgnamespace',
      'cfgowner',
      `format('DROP TEXT SEARCH CONFIGURATION IF EXISTS %I.%I CASCADE', n.nspname, g.cfgname)`
    ),
    wipeStatements(
      'pg_ts_dict',
      'i',
      'dictnamespace',
      'dictowner',
      `format('DROP TEXT SEARCH DICTIONARY IF EXISTS %I.%I CASCADE', n.nspname, i.dictname)`
    )
  ].join('\n  UNION ALL')}
  UNION ALL
  SELECT 3, format('SELECT pg_catalog.lo_unlink(%s)', o.oid)
    FROM pg_catalog.pg_largeobject_metadata o
   WHERE pg_catalog.pg_has_role(o.lomowner, 'USAGE')
  UNION ALL
  SELECT 1000 - config.position, format('DELETE FROM %I.%I %s', n.nspname, c.relname, e.extcondition[config.position])
    FROM pg_catalog.pg_extension e
    CROSS JOIN LATERAL pg_catalog.unnest(e.extconfig) WITH ORDINALITY AS config(rel, position)
    JOIN pg_catalog.pg_class c ON c.oid = config.rel AND c.relkind = 'r'
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
   WHERE pg_catalog.has_table_privilege(c.oid, 'DELETE')
  ) s;
  FOREACH statement IN ARRAY coalesce(statements, ARRAY[]::text[]) LOOP
    EXECUTE statement;
  END LOOP;
END
$wipe$;`.trim();

export function resetSql(deadline: Date): string {
  return `
SET search_path = pg_catalog, pg_temp;
BEGIN;
SET LOCAL idle_in_transaction_session_timeout = '30s';
DO $limit$
DECLARE
  remaining bigint := ceil(extract(epoch FROM to_timestamp(${deadline.getTime() / 1000}) - clock_timestamp()) * 1000);
BEGIN
  IF remaining <= 0 THEN
    RAISE EXCEPTION 'the reset started after its deadline';
  END IF;
  PERFORM set_config('statement_timeout', remaining::text, true);
END
$limit$;
${WIPE_SQL}
COMMIT;
`.trimStart();
}

export function countSql(excluded: { schema: string; name: string }[]): string {
  const skipped = excluded.length
    ? `AND (n.nspname, c.relname) NOT IN (${excluded
        .map((t) => `(${literal(t.schema)}, ${literal(t.name)})`)
        .join(', ')})`
    : '';
  return `
SET statement_timeout = 0;
SET search_path = pg_catalog, pg_temp;
SELECT format('SELECT json_build_object(''schema'', %L, ''table'', %L, ''rows'', count(*)) FROM ONLY %I.%I', n.nspname, c.relname, n.nspname, c.relname)
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
 WHERE c.relkind = 'r' AND c.relpersistence <> 't' AND ${USER_SCHEMA}
   AND ${notExtensionMember('pg_class', 'c.oid')} ${skipped}
\\gexec
`.trimStart();
}
