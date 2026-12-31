<script lang="ts">
	import { group } from '@orchardlabs/ui/motion';
	import { onMount } from 'svelte';
	import { apiFetch, instanceChecklist } from '$lib/stores';
	import {
		Card,
		Metric,
		SetupChecklist,
		Skeleton,
		SectionTitle,
		Swap,
		EmptyState
	} from '@orchardlabs/ui';
	import { Stack } from '$lib/components/ui';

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

	const metricsOf = (stats: Stats) => [
		{ label: 'Users', value: stats.userCount, href: '/admin/users' },
		{ label: 'Organizations', value: stats.orgCount, href: '/admin/organizations' },
		{ label: 'Projects', value: stats.projectCount, href: undefined },
		{ label: 'Apps', value: stats.deploymentCount, href: undefined }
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

{#snippet tiles(stats: Stats)}
	<div class="metrics" {@attach group('dim')}>
		{#each metricsOf(stats) as metric (metric.label)}
			<Card href={metric.href}>
				<Metric label={metric.label} value={metric.value.toLocaleString()} />
			</Card>
		{/each}
	</div>
{/snippet}

<SetupChecklist
	items={$instanceChecklist}
	loading={checking}
	description="These are optional. Each one turns on a feature."
	doneTitle="This instance is fully set up"
/>

<Stack gap="sm">
	<SectionTitle title="What is running here" />
	<Swap key={loading ? 'loading' : error ? 'error' : 'stats'}>
		{#if loading}
			<span class="sr-only" role="status">Loading instance stats</span>
			<Skeleton>{@render tiles(SAMPLE)}</Skeleton>
		{:else if error}
			<EmptyState
				kind="error"
				size="sm"
				title="Couldn't load instance stats"
				description={error}
				onretry={loadStats}
			/>
		{:else if stats}
			{@render tiles(stats)}
		{/if}
	</Swap>
</Stack>

<style>
	.metrics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: var(--gap-row);
	}
</style>
