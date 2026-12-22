import { randomBytes } from 'crypto';
import type * as k8s from '@kubernetes/client-node';
import { DDL_GUARD_SCHEMA } from './cnpg-checkpoint';
import { countSql, qualified, resetSql, WIPE_SQL } from './database-copy-sql';
import { databaseSourcePolicy } from './security-policies';
import { hardenedSecurityContext } from './trusted-images';

export const COPY_LABEL = 'orchard.my/database-copy';
export const COPY_CONTAINER = 'copy';
export const COPY_DEADLINE_SECONDS = 6 * 3600;
export const RESET_DEADLINE_SECONDS = 600;

const APP_NAME = 'orchard-database-copy';
const POSTGRES_UID = 26;
const MARK = 'orchard-copy';
const SSL_MODES = ['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'];

export interface CopyConnection {
  host: string;
  hostAddr?: string;
  port: number;
  user: string;
  password: string;
  database: string;
  sslMode?: string;
}

const SCRIPT_START = `
set -euo pipefail
umask 077
export LC_ALL=C PGCONNECT_TIMEOUT=15 PGAPPNAME=${MARK}
files="\${COPY_FILES:-/copy}"
cd "\${COPY_WORK:-/tmp}"
exec 3>&1
: > source.err
: > target.err

to_target() {
  PGHOST="$TARGET_HOST" PGPORT="$TARGET_PORT" PGUSER="$TARGET_USER" PGPASSWORD="$TARGET_PASSWORD" \\
    PGDATABASE="$TARGET_DATABASE" PGSSLMODE=prefer "$@"
}

say() { printf '${MARK} %s\\n' "$*" >&3; }

reason() {
  { grep -vE 'Broken pipe|could not write' "$1" || true; } |
    { grep -m1 -E 'ERROR|FATAL|error:' || true; } |
    sed -E 's/^psql:[^ ]*: //' | tr -d '\\r\\n' | cut -c1-900
}
`.trimStart();

export const RESET_SCRIPT = `${SCRIPT_START}
to_target psql --no-psqlrc --quiet --set ON_ERROR_STOP=1 --set VERBOSITY=terse \\
  --file="$files/wipe" > /dev/null 2> target.err || {
  say "error $(reason target.err)"
  exit 1
}
say "committed"
say "done"
`;

export const COPY_SCRIPT = `${SCRIPT_START}
from_source() {
  PGHOST="$SOURCE_HOST" PGHOSTADDR="$SOURCE_HOSTADDR" PGPORT="$SOURCE_PORT" PGUSER="$SOURCE_USER" \\
    PGPASSWORD="$SOURCE_PASSWORD" PGDATABASE="$SOURCE_DATABASE" PGSSLMODE="$SOURCE_SSLMODE" \\
    PGSSLROOTCERT="$SOURCE_SSLROOTCERT" "$@"
}

fail() {
  local source target
  source="$(reason source.err)"
  target="$(reason target.err)"
  say "error \${target:+target: $target}\${target:+\${source:+; }}\${source:+source: $source}"
  exit 1
}

mapfile -t excluded < "$files/exclude"
dump=(--no-owner --no-privileges --no-publications --no-subscriptions --no-security-labels
  --no-tablespaces --exclude-schema=${DDL_GUARD_SCHEMA})
for table in "\${excluded[@]}"; do dump+=("--exclude-table-data=$table"); done
restore=(--no-owner --no-privileges --file=-)

stream() {
  printf 'BEGIN;\\n' || return 1
  cat "$files/wipe" || return 1
  printf '\\n' || return 1
  pg_restore "\${restore[@]}" --section=pre-data --use-list=wanted schema.dump || return 1
  say "phase Copying data"
  from_source pg_dump "\${dump[@]}" --section=data || return 1
  say "phase Building indexes and constraints"
  pg_restore "\${restore[@]}" --section=post-data --use-list=wanted schema.dump || return 1
  printf '\\nCOMMIT;\\n' || return 1
}

say "phase Reading the schema"
from_source pg_dump "\${dump[@]}" --format=custom --section=pre-data --section=post-data \\
  --file=schema.dump 2> source.err || fail
pg_restore --list schema.dump > all 2> source.err || fail
{ grep -vE '^[0-9]+; [0-9]+ [0-9]+ (EVENT TRIGGER|EXTENSION|COMMENT - (EXTENSION|EVENT TRIGGER)|COMMENT - SCHEMA public) ' all || true; } |
  { grep -vF -f "$files/schemas" || true; } > wanted

stream 2> source.err |
  to_target psql --no-psqlrc --quiet --set ON_ERROR_STOP=1 --set VERBOSITY=terse > /dev/null 2> target.err ||
  fail
say "committed"

say "phase Updating statistics"
to_target psql --no-psqlrc --quiet --command=ANALYZE > /dev/null 2>&1 || true

if [ "$COPY_VERIFY" = 1 ]; then
  say "phase Comparing row counts"
  count=(psql --no-psqlrc --quiet --no-align --tuples-only --set ON_ERROR_STOP=1 --set VERBOSITY=terse)
  : > source.err
  from_source "\${count[@]}" --file="$files/count" 2> source.err | sort > source.counts || fail
  to_target "\${count[@]}" --file="$files/count" 2> target.err | sort > target.counts || fail
  say "matched $(comm -12 source.counts target.counts | wc -l)"
  comm -23 source.counts target.counts > source.only
  comm -13 source.counts target.counts > target.only
  while IFS= read -r line; do say "source $line"; done < <(head -n 500 source.only)
  while IFS= read -r line; do say "target $line"; done < <(head -n 500 target.only)
fi
say "done"
`;

export function copyJobName(): string {
  return `db-copy-${randomBytes(6).toString('hex')}`;
}

function copyLabels(name: string): Record<string, string> {
  return {
    'app.kubernetes.io/managed-by': 'orchard',
    'app.kubernetes.io/name': APP_NAME,
    [COPY_LABEL]: name
  };
}

export function assertCopyConnection(connection: CopyConnection): string | null {
  if (connection.sslMode && !SSL_MODES.includes(connection.sslMode)) {
    return `sslmode must be one of ${SSL_MODES.join(', ')}`;
  }
  return null;
}

export function copySecret(input: {
  name: string;
  namespace: string;
  owner: { name: string; uid: string };
  data: Record<string, string>;
}): k8s.V1Secret {
  return {
    apiVersion: 'v1',
    kind: 'Secret',
    type: 'Opaque',
    metadata: {
      name: input.name,
      namespace: input.namespace,
      labels: copyLabels(input.name),
      ownerReferences: [
        {
          apiVersion: 'v1',
          kind: 'Pod',
          name: input.owner.name,
          uid: input.owner.uid,
          blockOwnerDeletion: false
        }
      ]
    },
    stringData: input.data
  };
}

function targetData(target: CopyConnection): Record<string, string> {
  return {
    TARGET_HOST: target.host,
    TARGET_PORT: String(target.port),
    TARGET_USER: target.user,
    TARGET_PASSWORD: target.password,
    TARGET_DATABASE: target.database
  };
}

export function copyData(input: {
  source: CopyConnection;
  target: CopyConnection;
  excluded: { schema: string; name: string }[];
  extensionSchemas: string[];
  replace: boolean;
  verify: boolean;
}): Record<string, string> {
  const { source } = input;
  const verifies = source.sslMode === 'verify-ca' || source.sslMode === 'verify-full';
  return {
    SOURCE_HOST: source.host,
    SOURCE_HOSTADDR: source.hostAddr ?? '',
    SOURCE_PORT: String(source.port),
    SOURCE_USER: source.user,
    SOURCE_PASSWORD: source.password,
    SOURCE_DATABASE: source.database,
    SOURCE_SSLMODE: verifies ? 'verify-full' : source.sslMode || 'prefer',
    SOURCE_SSLROOTCERT: verifies ? 'system' : '',
    ...targetData(input.target),
    COPY_VERIFY: input.verify ? '1' : '0',
    ...copyFiles(input)
  };
}

export function resetData(input: {
  target: CopyConnection;
  deadline: Date;
}): Record<string, string> {
  return {
    ...targetData(input.target),
    run: RESET_SCRIPT,
    wipe: resetSql(input.deadline)
  };
}

export function copyFiles(input: {
  excluded: { schema: string; name: string }[];
  extensionSchemas: string[];
  replace: boolean;
}): Record<string, string> {
  const schemas = ['public', ...input.extensionSchemas.filter((s) => s !== 'public')];
  return {
    run: COPY_SCRIPT,
    exclude: input.excluded.map((t) => `${qualified(t)}\n`).join(''),
    schemas: schemas.map((s) => ` SCHEMA - ${s} \n`).join(''),
    wipe: input.replace ? WIPE_SQL : '',
    count: countSql(input.excluded)
  };
}

const TARGET_KEYS = [
  'TARGET_HOST',
  'TARGET_PORT',
  'TARGET_USER',
  'TARGET_PASSWORD',
  'TARGET_DATABASE'
];

const SOURCE_KEYS = [
  'SOURCE_HOST',
  'SOURCE_HOSTADDR',
  'SOURCE_PORT',
  'SOURCE_USER',
  'SOURCE_PASSWORD',
  'SOURCE_DATABASE',
  'SOURCE_SSLMODE',
  'SOURCE_SSLROOTCERT'
];

const PROFILES = {
  copy: {
    env: [...SOURCE_KEYS, ...TARGET_KEYS, 'COPY_VERIFY'],
    files: ['run', 'exclude', 'schemas', 'wipe', 'count'],
    deadlineSeconds: COPY_DEADLINE_SECONDS
  },
  reset: {
    env: TARGET_KEYS,
    files: ['run', 'wipe'],
    deadlineSeconds: RESET_DEADLINE_SECONDS
  }
};

export function copyPod(input: {
  name: string;
  namespace: string;
  image: string;
  runtimeClassName?: string;
  kind: keyof typeof PROFILES;
}): k8s.V1Pod {
  const profile = PROFILES[input.kind];
  const security = hardenedSecurityContext();
  return {
    apiVersion: 'v1',
    kind: 'Pod',
    metadata: {
      name: input.name,
      namespace: input.namespace,
      labels: copyLabels(input.name)
    },
    spec: {
      ...(input.runtimeClassName ? { runtimeClassName: input.runtimeClassName } : {}),
      restartPolicy: 'Never',
      automountServiceAccountToken: false,
      enableServiceLinks: false,
      activeDeadlineSeconds: profile.deadlineSeconds,
      terminationGracePeriodSeconds: 1,
      securityContext: {
        runAsNonRoot: true,
        runAsUser: POSTGRES_UID,
        runAsGroup: POSTGRES_UID,
        seccompProfile: security.seccompProfile
      },
      containers: [
        {
          name: COPY_CONTAINER,
          image: input.image,
          imagePullPolicy: 'IfNotPresent',
          command: ['bash', '/copy/run'],
          env: [
            { name: 'HOME', value: '/tmp' },
            ...profile.env.map((key) => ({
              name: key,
              valueFrom: { secretKeyRef: { name: input.name, key } }
            }))
          ],
          securityContext: {
            ...security,
            capabilities: { drop: ['ALL'] },
            readOnlyRootFilesystem: true,
            runAsNonRoot: true
          },
          resources: {
            requests: { cpu: '100m', memory: '128Mi', 'ephemeral-storage': '64Mi' },
            limits: { cpu: '1', memory: '512Mi', 'ephemeral-storage': '640Mi' }
          },
          volumeMounts: [
            { name: 'copy', mountPath: '/copy', readOnly: true },
            { name: 'tmp', mountPath: '/tmp' }
          ]
        }
      ],
      volumes: [
        {
          name: 'copy',
          secret: {
            secretName: input.name,
            items: profile.files.map((key) => ({ key, path: key }))
          }
        },
        { name: 'tmp', emptyDir: { sizeLimit: '512Mi' } }
      ]
    }
  };
}

export function copySourcePolicy(input: {
  name: string;
  sourceNamespace: string;
  sourceCluster: string;
  targetNamespace: string;
}): k8s.V1NetworkPolicy {
  return databaseSourcePolicy({
    name: input.name,
    labels: copyLabels(input.name),
    sourceNamespace: input.sourceNamespace,
    sourceClusterName: input.sourceCluster,
    targetNamespace: input.targetNamespace,
    targetPodLabels: { [COPY_LABEL]: input.name }
  });
}

export interface CopyLog {
  phase: string | null;
  committed: boolean;
  done: boolean;
  error: string | null;
  matched: number | null;
  drift: { table: string; expected: number | null; actual: number | null }[];
}

export function parseCopyLog(log: string): CopyLog {
  const out: CopyLog = {
    phase: null,
    committed: false,
    done: false,
    error: null,
    matched: null,
    drift: []
  };
  const drift = new Map<string, CopyLog['drift'][number]>();
  for (const line of log.split('\n')) {
    const match = line.match(new RegExp(`^${MARK} ([a-z]+)(?: (.*))?$`));
    if (!match) continue;
    const [, kind, rest = ''] = match;
    if (kind === 'phase') out.phase = rest;
    else if (kind === 'committed') out.committed = true;
    else if (kind === 'done') out.done = true;
    else if (kind === 'error') out.error = rest.trim() || null;
    else if (kind === 'matched') out.matched = Number(rest) || 0;
    else if (kind === 'source' || kind === 'target') {
      try {
        const row = JSON.parse(rest);
        const table = `${row.schema}.${row.table}`;
        const entry = drift.get(table) ?? { table, expected: null, actual: null };
        entry[kind === 'source' ? 'expected' : 'actual'] = Number(row.rows);
        drift.set(table, entry);
      } catch {
        continue;
      }
    }
  }
  out.drift = [...drift.values()].sort((a, b) => a.table.localeCompare(b.table));
  return out;
}

export function driftSummary(drift: CopyLog['drift']): string {
  const count = (n: number | null) => (n === null ? 'missing' : String(n));
  const shown = drift
    .slice(0, 20)
    .map((d) => `${d.table} (source ${count(d.expected)}, target ${count(d.actual)})`);
  if (drift.length > shown.length) shown.push(`and ${drift.length - shown.length} more`);
  return shown.join(', ');
}
