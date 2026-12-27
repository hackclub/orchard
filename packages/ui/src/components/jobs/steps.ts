import type { JobStepDraft } from './types';

export function emptyStepDraft(type: JobStepDraft['type'] = 'script'): JobStepDraft {
  return {
    name: '',
    type,
    deploymentId: '',
    image: '',
    command: '',
    script: '',
    scriptRuntime: 'bash',
    envVars: [],
    cpuRequestMilli: null,
    memoryRequestBytes: null,
    timeoutSeconds: 1800,
    retries: 0
  };
}

export function draftError(steps: JobStepDraft[]): string | null {
  if (steps.length === 0) return 'Add at least one step';
  for (let i = 0; i < steps.length; i += 1) {
    const s = steps[i];
    const n = i + 1;
    if (s.type === 'script' && !s.script.trim()) return `Step ${n}: write a script`;
    if (s.type === 'image' && !s.image.trim()) return `Step ${n}: enter an image`;
    if (s.type === 'app' && !s.deploymentId) return `Step ${n}: select an app`;
    if (s.type === 'app' && !s.command.trim()) return `Step ${n}: enter a command`;
  }
  return null;
}
