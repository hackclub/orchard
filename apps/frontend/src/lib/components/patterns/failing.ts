import type { AttentionItem } from '@orchardlabs/ui';
import { Box, Database, Timer } from '@lucide/svelte';

export type FailingApp = {
	label: string;
	href: string;
	reason?: string;
	at?: string;
	kind?: 'deployment' | 'database' | 'job';
	icon?: string | null;
};

const KIND_ICON = { deployment: Box, database: Database, job: Timer };

export const attentionItems = (apps: FailingApp[]): AttentionItem[] =>
	apps.map((app) => ({
		id: app.href,
		title: app.label,
		reason: app.reason,
		href: app.href,
		icon: KIND_ICON[app.kind ?? 'deployment'],
		image: app.icon
	}));

export { oncePerResource } from './once-per-resource';
