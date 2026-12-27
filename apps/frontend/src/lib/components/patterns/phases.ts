import type { ActivityPhase, PhaseTone } from '@orchardlabs/ui';

const TONE: Record<string, PhaseTone> = {
	queue: 'neutral',
	schedule: 'amber-soft',
	start: 'amber',
	clone: 'violet',
	build: 'blue',
	push: 'green',
	rollout: 'green-soft'
};

export const phaseTone = (id?: string): PhaseTone => TONE[id ?? ''] ?? 'blue';

export const withTones = (phases: ActivityPhase[] = []): ActivityPhase[] =>
	phases.map((phase) => ({ ...phase, tone: phase.tone ?? phaseTone(phase.id) }));
