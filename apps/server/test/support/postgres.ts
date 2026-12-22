import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toolAvailable } from './tools';

export const postgresTools = toolAvailable('initdb', ['--version']);

export interface LocalPostgres {
  socket: string;
  psql(user: string, database: string, sql: string): string;
  run(
    tool: string,
    args: string[],
    input?: string
  ): { status: number | null; stdout: string; stderr: string };
  stop(): void;
}

export function startPostgres(): LocalPostgres {
  const socket = mkdtempSync(join(tmpdir(), 'opg-'));
  const data = join(socket, 'data');
  execFileSync('initdb', ['-D', data, '-U', 'postgres', '--auth=trust', '--no-sync'], {
    stdio: 'ignore'
  });
  execFileSync(
    'pg_ctl',
    [
      '-D',
      data,
      '-l',
      join(socket, 'log'),
      '-o',
      `-k ${socket} -c listen_addresses='' -c shared_buffers=16MB -c fsync=off`,
      '-w',
      'start'
    ],
    { stdio: 'ignore' }
  );
  const env = { ...process.env, PGHOST: socket, PGPORT: '5432' };
  const run: LocalPostgres['run'] = (tool, args, input) => {
    const out = spawnSync(tool, args, { env, input, encoding: 'utf8' });
    return { status: out.status, stdout: out.stdout, stderr: out.stderr };
  };
  return {
    socket,
    run,
    psql(user, database, sql) {
      const out = run('psql', [
        '-X',
        '-qAt',
        '-v',
        'ON_ERROR_STOP=1',
        '-U',
        user,
        '-d',
        database,
        '-c',
        sql
      ]);
      if (out.status !== 0) throw new Error(out.stderr);
      return out.stdout.trim();
    },
    stop() {
      spawnSync('pg_ctl', ['-D', data, '-m', 'immediate', 'stop'], { stdio: 'ignore' });
      rmSync(socket, { recursive: true, force: true });
    }
  };
}
