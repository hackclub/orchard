import type { RecentBuild, StatusMeta } from '@orchardlabs/ui';
import { withTones } from './phases';

export type BuildPhaseItem = { id: string; label: string; ms: number; live?: boolean };

export type BuildItem = {
	id: string;
	app: string;
	kind?: 'deployment' | 'database' | 'job';
	icon?: string | null;
	message: string;
	status: StatusMeta;
	at: string;
	href: string;
	branch?: string;
	duration?: string;
	progress?: number;
	stage?: number;
	stages?: string[];
	eta?: string;
	elapsed?: string;
	image?: string | null;
	project?: string;
	projectIcon?: string | null;
	phases?: BuildPhaseItem[];
	startedAt?: string;
};

export const recentBuilds = (builds: BuildItem[], now = Date.now()): RecentBuild[] =>
	builds.map((build) => ({
		id: build.id,
		title: build.app,
		context: build.project,
		image: build.projectIcon,
		message: build.message,
		branch: build.branch,
		status: build.status,
		at: build.at,
		href: build.href,
		duration: build.duration,
		eta: build.eta,
		phases: withTones(build.phases).map((phase) => (phase.live ? { ...phase, since: now } : phase))
	}));

export const sampleBuilds = (status: StatusMeta, apps: string[]): RecentBuild[] =>
	recentBuilds(
		apps.map((app) => ({
			id: app,
			app,
			project: 'Storefront',
			message: 'Update dependencies',
			status,
			at: '2026-01-01T00:00:00Z',
			href: `#${app}`,
			branch: 'main',
			duration: '1m 20s'
		}))
	);
