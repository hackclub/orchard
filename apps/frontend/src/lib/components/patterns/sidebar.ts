import type { StatusMeta, IconComponent as Icon } from '@orchardlabs/ui';

export type SidebarItem = {
	label: string;
	href: string;
	icon?: Icon;
	active?: boolean;
	status?: StatusMeta;
	count?: number;
};

export type SidebarSection = { label?: string; items: SidebarItem[]; tiles?: boolean };

export type FailingApp = {
	label: string;
	href: string;
	reason?: string;
	at?: string;
	kind?: 'deployment' | 'database' | 'job';
	icon?: string | null;
};
