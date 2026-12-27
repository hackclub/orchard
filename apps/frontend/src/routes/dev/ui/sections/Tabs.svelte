<script lang="ts">
	import { Settings, SquareTerminal } from 'lucide-svelte';
	import { Card, Tabs as LibraryTabs } from '@orchardlabs/ui';
	import Tabs from '$lib/components/ui/Tabs.svelte';
	import SessionTabs from '$lib/components/ui/SessionTabs.svelte';

	let tab = $state<'overview' | 'logs' | 'metrics' | 'settings'>('overview');
	let session = $state('logs');
	let shells = $state([
		{ id: 'sh-1', label: 'psql', icon: SquareTerminal, closable: true },
		{ id: 'sh-2', label: 'shell votes-2', icon: SquareTerminal, closable: true, bell: true }
	]);
	let section = $state<'overview' | 'variables' | 'compose' | 'members' | 'settings'>('overview');
</script>

<Card title="Tabs">
	<Tabs
		bind:value={tab}
		tabs={[
			{ id: 'overview', label: 'Overview' },
			{ id: 'logs', label: 'Logs' },
			{ id: 'metrics', label: 'Metrics' },
			{ id: 'settings', label: 'Settings', count: 2 }
		]}
	/>
</Card>

<Card
	title="Page tabs"
	description="Sections of a page: a glass capsule whose raised segment slides to the pick."
>
	<LibraryTabs
		variant="pill"
		class="capsule"
		label="Project sections"
		bind:value={section}
		tabs={[
			{ id: 'overview', label: 'Overview', count: 4 },
			{ id: 'variables', label: 'Variables' },
			{ id: 'compose', label: 'Compose', count: 3 },
			{ id: 'members', label: 'Members', count: 3 },
			{ id: 'settings', label: 'Settings' }
		]}
	/>
	<SessionTabs
		label="Console"
		items={[{ id: 'logs', label: 'Logs' }, { id: 'killed', label: 'Killed' }, ...shells]}
		bind:value={session}
		onclose={(id) => (shells = shells.filter((s) => s.id !== id))}
	/>
</Card>
