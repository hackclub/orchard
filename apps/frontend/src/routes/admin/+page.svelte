<script lang="ts">
	import { group } from '@orchardlabs/ui/motion';
	import { onMount } from 'svelte';
	import { apiFetch, instanceChecklist } from '$lib/stores';
	import {
		Alert,
		Card,
		Metric,
		SetupChecklist,
		Skeleton,
		SectionTitle,
		Swap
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

	const metrics = $derived(
		stats
			? [
					{ label: 'Users', value: stats.userCount, href: '/admin/users' },
					{ label: 'Organizations', value: stats.orgCount, href: '/admin/organizations' },
					{ label: 'Projects', value: stats.projectCount, href: undefined },
					{ label: 'Apps', value: stats.deploymentCount, href: undefined }
				]
			: []
	);

	onMount(async () => {
		await instanceChecklist.load(true);
		checking = false;
	});

	onMount(async () => {
		try {
			const response = await apiFetch('/apiv1/admin/stats');
			if (!response.ok) throw new Error("Couldn't load instance stats");
			stats = await response.json();
		} catch (e) {
			error = e instanceof Error ? e.message : "Couldn't load instance stats";
		} finally {
			loading = false;
		}
	});
</script>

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
			<Skeleton class="h-20 w-full" />
		{:else if error}
			<Alert tone="error" title="Couldn't load instance stats">{error}</Alert>
		{:else}
			<div class="metrics" {@attach group('dim')}>
				{#each metrics as metric (metric.label)}
					<Card href={metric.href}>
						<Metric label={metric.label} value={metric.value.toLocaleString()} />
					</Card>
				{/each}
			</div>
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
