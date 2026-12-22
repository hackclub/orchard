import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test, { mock } from 'node:test';
import * as k8s from '@kubernetes/client-node';
import {
  EXEC_CONNECTION_LOST,
  EXEC_RESULT_LOST,
  execConnectVerdict,
  execVerdict
} from '../src/kubernetes/exec-outcome';
import { K8sCnpgService } from '../src/kubernetes/k8s-cnpg.service';

const exited = (code: number) => ({
  status: 'Failure',
  reason: 'NonZeroExitCode',
  message: `command terminated with non-zero exit code: exit status ${code}`,
  details: { causes: [{ reason: 'ExitCode', message: String(code) }] }
});
const LOST = 'waiting on pid 57: urpc method "containerManager.WaitPID" failed: EOF';

test('exit codes are reported as they are', () => {
  assert.deepEqual(execVerdict({ status: 'Success' }, ''), {
    success: true,
    exitCode: 0,
    outcome: 'exited',
    error: null
  });
  assert.equal(execVerdict(exited(3), '').exitCode, 3);
});

test('a lost WaitPID result is unknown, wherever the text shows up', () => {
  const verdicts = [
    execVerdict({ status: 'Failure', reason: 'InternalError', message: LOST }, ''),
    execVerdict({ status: 'Failure', reason: 'InternalError' }, LOST),
    execVerdict(exited(128), LOST)
  ];
  for (const verdict of verdicts) {
    assert.equal(verdict.outcome, 'unknown');
    assert.equal(verdict.exitCode, null);
    assert.equal(verdict.error, EXEC_RESULT_LOST);
  }
});

test('a command that printed the text itself keeps its exit code', () => {
  assert.equal(execVerdict(exited(2), LOST).exitCode, 2);
  assert.equal(execVerdict({ status: 'Success' }, LOST).success, true);
});

test('only a proven refusal counts as not started', () => {
  const missing = 'OCI runtime exec failed: exec: "curl": executable file not found in $PATH';
  assert.equal(execVerdict({ status: 'Failure', message: missing }, '').outcome, 'not_started');
  assert.equal(execVerdict({ status: 'Failure', message: 'boom' }, '').outcome, 'unknown');
  assert.equal(execConnectVerdict('Unexpected server response: 404').outcome, 'not_started');
  assert.equal(execConnectVerdict('socket hang up').outcome, 'unknown');
});

function service(): K8sCnpgService {
  const svc = Object.create(K8sCnpgService.prototype);
  svc.kcIn = async () => ({});
  return svc;
}

test('runExec runs the command once and keeps the output of a lost result', async () => {
  let runs = 0;
  mock.method(k8s.Exec.prototype, 'exec', async (...args: any[]) => {
    runs += 1;
    const [, , , , stdout, stderr, , , status] = args;
    stdout.write('partial');
    stderr.write(LOST);
    stdout.end();
    stderr.end();
    status({ status: 'Failure', reason: 'InternalError', message: LOST });
    return new EventEmitter();
  });
  try {
    const result = await service().runExec('ns', 'web-1', ['migrate'], 'app');
    assert.equal(runs, 1);
    assert.equal(result.stdout, 'partial');
    assert.equal(result.outcome, 'unknown');
    assert.equal(result.error, EXEC_RESULT_LOST);
  } finally {
    mock.restoreAll();
  }
});

test('runExec reports a connection that closes without a result', async () => {
  const socket = new EventEmitter();
  mock.method(k8s.Exec.prototype, 'exec', async () => {
    setTimeout(() => socket.emit('close'), 5);
    return socket;
  });
  try {
    const result = await service().runExec('ns', 'web-1', ['migrate'], 'app');
    assert.equal(result.success, false);
    assert.equal(result.error, EXEC_CONNECTION_LOST);
  } finally {
    mock.restoreAll();
  }
});
