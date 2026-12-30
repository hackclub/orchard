import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, chmodSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decideEngine } from '../src/docker/fc/build-backend-router';
import {
  sproutArgsFromBuildctl,
  sproutBranchKey,
  sproutBuildScript
} from '../src/docker/fc/sprout-step';
import {
  parseSproutRouting,
  SPROUT_ROUTINGS,
  type SproutRouting
} from '../src/instance-settings/instance-settings.service';

const on = () => Promise.resolve(true);
const off = () => Promise.resolve(false);
const never = () => {
  throw new Error('flag must not be evaluated');
};

test('sprout is off unless the instance turns it on', async () => {
  for (const override of [null, 'firecracker', 'sprout']) {
    assert.equal(
      await decideEngine({ override, buildType: 'dockerfile', routing: 'off', flag: never }),
      'buildkit'
    );
  }
});

test('railpack builds never use sprout', async () => {
  for (const routing of SPROUT_ROUTINGS) {
    assert.equal(
      await decideEngine({ override: 'sprout', buildType: 'railpack', routing, flag: never }),
      'buildkit'
    );
  }
});

test('the per-app override opts in and the kubernetes override opts out', async () => {
  const cases: [SproutRouting, string | null, 'sprout' | 'buildkit'][] = [
    ['per_app', 'sprout', 'sprout'],
    ['per_app', null, 'buildkit'],
    ['per_app', 'firecracker', 'buildkit'],
    ['all', null, 'sprout'],
    ['all', 'kubernetes', 'buildkit'],
    ['flag', 'sprout', 'sprout']
  ];
  for (const [routing, override, want] of cases) {
    assert.equal(
      await decideEngine({ override, buildType: 'dockerfile', routing, flag: never }),
      want,
      `${routing}/${override}`
    );
  }
});

test('flag routing follows the flag and fails closed', async () => {
  assert.equal(
    await decideEngine({ override: null, buildType: 'dockerfile', routing: 'flag', flag: on }),
    'sprout'
  );
  assert.equal(
    await decideEngine({ override: null, buildType: 'dockerfile', routing: 'flag', flag: off }),
    'buildkit'
  );
  assert.equal(
    await decideEngine({
      override: null,
      buildType: 'dockerfile',
      routing: 'flag',
      flag: () => Promise.reject(new Error('posthog down'))
    }),
    'buildkit'
  );
});

test('routing values parse strictly', () => {
  assert.equal(parseSproutRouting(' ALL '), 'all');
  assert.equal(parseSproutRouting('on'), null);
  assert.equal(parseSproutRouting(undefined), null);
});

const buildctlArgs = [
  'build',
  '--progress',
  'rawjson',
  '--frontend',
  'dockerfile.v0',
  '--local',
  'context=apps/web',
  '--local',
  'dockerfile=apps/web',
  '--opt',
  'filename=Dockerfile.prod',
  '--opt',
  'platform=linux/amd64',
  '--opt',
  'target=runner',
  '--opt',
  { shell: 'build-arg:API_URL="$BUILD_ARG_0"' },
  '--secret',
  'id=TOKEN,env=BUILD_ARG_1',
  '--output',
  'type=image,"name=fc-registry:5000/p/app:1",push=true'
];

test('sprout gets the same frontend inputs as buildctl', () => {
  assert.deepEqual(sproutArgsFromBuildctl(buildctlArgs), [
    '--context',
    'apps/web',
    '--dockerfile-dir',
    'apps/web',
    '--opt',
    'filename=Dockerfile.prod',
    '--opt',
    'platform=linux/amd64',
    '--opt',
    'target=runner',
    '--opt',
    { shell: 'build-arg:API_URL="$BUILD_ARG_0"' },
    '--secret',
    'id=TOKEN,env=BUILD_ARG_1'
  ]);
});

test('anything sprout does not understand keeps buildctl', () => {
  assert.equal(sproutArgsFromBuildctl(['build', '--frontend', 'gateway.v0']), null);
  assert.equal(sproutArgsFromBuildctl(['build', '--import-cache', 'type=local']), null);
  assert.equal(sproutArgsFromBuildctl(['build', '--local', 'other=x']), null);
});

function runScript(script: string, sproutExit: number) {
  const dir = mkdtempSync(join(tmpdir(), 'sprout-step-'));
  const log = join(dir, 'log');
  for (const [name, code] of [
    ['sprout', sproutExit],
    ['buildctl', 0]
  ] as const) {
    const p = join(dir, name);
    writeFileSync(p, `#!/bin/sh\necho "${name} $*" >> ${log}\nexit ${code}\n`);
    chmodSync(p, 0o755);
  }
  let status = 0;
  try {
    execFileSync('/bin/sh', ['-c', script], {
      env: { PATH: `${dir}:/usr/bin:/bin` },
      stdio: 'pipe'
    });
  } catch (error) {
    status = (error as { status: number }).status;
  }
  return { status, log: readFileSync(log, 'utf8') };
}

const script = (trusted: boolean) =>
  sproutBuildScript({
    sproutArgs: sproutArgsFromBuildctl(buildctlArgs)!,
    pushRef: 'fc-registry:5000/p/app:1',
    trusted,
    branchKey: sproutBranchKey({ deploymentId: 'dep', branch: 'feature/x' }),
    buildctlCommand: 'buildctl --addr unix:///run/buildkit/buildkitd.sock build'
  }).replaceAll('/cache/sprout', join(tmpdir(), 'sprout-step-state'));

test('a sprout success never runs buildctl', () => {
  const r = runScript(script(true), 0);
  assert.equal(r.status, 0);
  assert.match(r.log, /^sprout build /);
  assert.doesNotMatch(r.log, /buildctl/);
  assert.match(r.log, /--trusted/);
});

test('unsupported and internal failures fall back to the same buildctl command', () => {
  for (const code of [3, 4]) {
    const r = runScript(script(true), code);
    assert.equal(r.status, 0, `exit ${code}`);
    assert.match(r.log, /buildctl --addr unix:\/\/\/run\/buildkit\/buildkitd.sock build/);
  }
});

test('a failing user RUN step fails the build without BuildKit', () => {
  const r = runScript(script(true), 1);
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.log, /buildctl/);
});

test('builds off the tracked branch get a private cache view', () => {
  const r = runScript(script(false), 0);
  assert.match(r.log, /--branch dep:feature\/x/);
  assert.doesNotMatch(r.log, /--trusted/);
});
