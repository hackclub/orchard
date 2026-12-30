import { shellQuote } from '../build-input';

export type StepArg = string | { shell: string };

export const SPROUT_UNSUPPORTED_EXIT = 3;
export const SPROUT_INTERNAL_EXIT = 4;
export const SPROUT_STATE_DIR = '/cache/sprout';

const render = (arg: StepArg) => (typeof arg === 'string' ? shellQuote(arg) : arg.shell);

export function sproutArgsFromBuildctl(args: StepArg[]): StepArg[] | null {
  const out: StepArg[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const next = args[i + 1];
    if (arg === 'build') continue;
    if (arg === '--progress' || arg === '--frontend' || arg === '--output') {
      if (arg === '--frontend' && next !== 'dockerfile.v0') return null;
      i++;
      continue;
    }
    if (arg === '--local') {
      if (typeof next !== 'string') return null;
      const [name, dir] = splitOnce(next);
      if (name === 'context') out.push('--context', dir);
      else if (name === 'dockerfile') out.push('--dockerfile-dir', dir);
      else return null;
      i++;
      continue;
    }
    if (arg === '--opt' || arg === '--secret') {
      if (next === undefined) return null;
      out.push(arg, next);
      i++;
      continue;
    }
    return null;
  }
  return out;
}

function splitOnce(s: string): [string, string] {
  const i = s.indexOf('=');
  return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)];
}

export function sproutBranchKey(input: { deploymentId?: string; branch?: string }): string {
  return `${input.deploymentId ?? 'build'}:${input.branch ?? 'upload'}`;
}

export function sproutBuildScript(input: {
  sproutArgs: StepArg[];
  pushRef: string;
  trusted: boolean;
  branchKey: string;
  extraOpts?: string;
  buildctlCommand: string;
}): string {
  const args: StepArg[] = [
    'build',
    ...input.sproutArgs,
    '--state',
    SPROUT_STATE_DIR,
    '--push',
    input.pushRef,
    '--insecure',
    '--progress',
    'rawjson',
    ...(input.trusted ? ['--trusted'] : ['--branch', input.branchKey])
  ];
  const line = `sprout ${args.map(render).join(' ')}${input.extraOpts ?? ''} --quota "$SPROUT_QUOTA"`;
  return [
    `SPROUT_QUOTA="$(df -Pk /cache 2>/dev/null | awk 'NR==2 { printf "%dK", $2 * 4 / 10 }')"`,
    `mkdir -p ${SPROUT_STATE_DIR}`,
    'sprout_rc=0',
    `${line} || sprout_rc=$?`,
    'case "$sprout_rc" in',
    '  0) ;;',
    `  ${SPROUT_UNSUPPORTED_EXIT}|${SPROUT_INTERNAL_EXIT})`,
    `    echo "=== sprout handed this build to BuildKit (exit $sprout_rc) ==="`,
    `    ${input.buildctlCommand}`,
    '    ;;',
    '  *) exit "$sprout_rc" ;;',
    'esac',
    ''
  ].join('\n');
}
