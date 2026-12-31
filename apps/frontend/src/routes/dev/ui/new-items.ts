import { Box, Database, LayoutTemplate, Timer } from '@lucide/svelte';
import type { NewMenuItem } from '@orchardlabs/ui';

export const NEW_ITEMS: NewMenuItem[] = [
	{ id: 'deployment', label: 'App', description: 'From a repo or image', icon: Box },
	{ id: 'database', label: 'Database', description: 'Postgres, Redis and more', icon: Database },
	{ id: 'job', label: 'Job', description: 'Runs on a schedule', icon: Timer },
	{
		id: 'template',
		label: 'From a template',
		description: 'Ready-made apps and stacks',
		icon: LayoutTemplate
	}
];
