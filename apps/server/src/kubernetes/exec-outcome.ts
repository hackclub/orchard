import type * as k8s from '@kubernetes/client-node';

export type ExecOutcome = 'exited' | 'not_started' | 'unknown';

export interface ExecVerdict {
  success: boolean;
  exitCode: number | null;
  outcome: ExecOutcome;
  error: string | null;
}

export const EXEC_RESULT_LOST =
  'The sandbox lost the result of this command. The command may have run, so check what it changed before you run it again.';

export const EXEC_CONNECTION_LOST =
  'The connection to the pod closed before the command reported a result. The command may have run, so check what it changed before you run it again.';

const SANDBOX_LOST_RESULT = /(?:WaitPID|waiting on pid \d+)[\s\S]{0,300}\bEOF\b/i;
const NEVER_STARTED =
  /executable file not found|error finding executable|no such file or directory|permission denied/i;
const SHIM_LOST_EXIT_CODE = 128;

function reportedExitCode(status: k8s.V1Status): number | null {
  const cause = status.details?.causes?.find((c) => c.reason === 'ExitCode');
  const code = Number(cause?.message);
  return cause?.message && Number.isInteger(code) ? code : null;
}

export function execVerdict(status: k8s.V1Status, stderr: string): ExecVerdict {
  if (status.status === 'Success') {
    return { success: true, exitCode: 0, outcome: 'exited', error: null };
  }
  const exitCode = reportedExitCode(status);
  const message = status.message ?? '';
  const mayBeLost = exitCode === null || exitCode === SHIM_LOST_EXIT_CODE;
  if (mayBeLost && SANDBOX_LOST_RESULT.test(`${message}\n${stderr}`)) {
    return { success: false, exitCode: null, outcome: 'unknown', error: EXEC_RESULT_LOST };
  }
  if (exitCode !== null) return { success: false, exitCode, outcome: 'exited', error: null };
  return {
    success: false,
    exitCode: null,
    outcome: NEVER_STARTED.test(message) ? 'not_started' : 'unknown',
    error: message || 'Kubernetes reported a failure without a reason'
  };
}

export function execConnectVerdict(message: string): ExecVerdict {
  const refused = /Unexpected server response: \d+|ECONNREFUSED|ENOTFOUND/.test(message);
  return {
    success: false,
    exitCode: null,
    outcome: refused ? 'not_started' : 'unknown',
    error: message
  };
}
