export type FailingApp = {
	label: string;
	href: string;
	reason?: string;
	at?: string;
	kind?: 'deployment' | 'database' | 'job';
	icon?: string | null;
};
