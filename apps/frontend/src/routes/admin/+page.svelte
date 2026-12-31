<script lang="ts">
	import { onMount } from 'svelte';
	import { apiFetch, instanceChecklist } from '$lib/stores';
	import { SetupChecklist, Skeleton, Swap, EmptyState } from '@orchardlabs/ui';

	interface Stats {
		userCount: number;
		orgCount: number;
		projectCount: number;
		deploymentCount: number;
	}

	let stats = $state<Stats | null>(null);
	let loading = $state(true);
	let checking = $state(true);
	let error = $state<string | null>(null);

	const SAMPLE: Stats = { userCount: 10, orgCount: 4, projectCount: 12, deploymentCount: 30 };

	const count = (value: number, one: string, many: string) =>
		`${value.toLocaleString()} ${value === 1 ? one : many}`;
	const factsOf = (stats: Stats) => [
		{ text: count(stats.userCount, 'user', 'users'), href: '/admin/users' },
		{
			text: count(stats.orgCount, 'organization', 'organizations'),
			href: '/admin/organizations'
		},
		{ text: count(stats.projectCount, 'project', 'projects'), href: undefined },
		{ text: count(stats.deploymentCount, 'app', 'apps'), href: undefined }
	];

	async function loadStats() {
		loading = true;
		error = null;
		try {
			const response = await apiFetch('/apiv1/admin/stats');
			if (!response.ok) throw new Error(`The server answered ${response.status}.`);
			stats = await response.json();
		} catch (e) {
			error = e instanceof Error ? e.message : 'Request failed';
		} finally {
			loading = false;
		}
	}

	onMount(async () => {
		await instanceChecklist.load(true);
		checking = false;
	});

	onMount(loadStats);
</script>

{#snippet facts(stats: Stats)}
	<p class="facts">
		{#each factsOf(stats) as fact (fact.text)}
			{#if fact.href}
				<a data-lift="text" href={fact.href}>{fact.text}</a>
			{:else}
				<span>{fact.text}</span>
			{/if}
		{/each}
	</p>
{/snippet}

<Swap key={loading ? 'loading' : error ? 'error' : 'stats'}>
	{#if loading}
		<span class="sr-only" role="status">Loading instance stats</span>
		<Skeleton>{@render facts(SAMPLE)}</Skeleton>
	{:else if error}
		<EmptyState
			kind="error"
			size="sm"
			title="Couldn't load instance stats"
			description={error}
			onretry={loadStats}
		/>
	{:else if stats}
		{@render facts(stats)}
	{/if}
</Swap>

<SetupChecklist
	items={$instanceChecklist}
	loading={checking}
	description="These are optional. Each one turns on a feature."
	doneTitle="This instance is fully set up"
/>

<style>
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
		margin: 0;
		color: var(--text-muted);
		font-size: var(--text-callout);
		line-height: var(--lh-callout);
		font-variant-numeric: tabular-nums;
	}
	.facts a {
		color: inherit;
		text-decoration: underline;
		text-decoration-color: var(--border-default);
		text-underline-offset: 2px;
	}
</style>
