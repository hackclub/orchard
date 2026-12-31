<script lang="ts">
	import { onMount } from 'svelte';
	import { EmptyState } from '@orchardlabs/ui';
	import DataPane from '$lib/components/ui/DataPane.svelte';
	import { telemetry, type TelemetryPreview } from '$lib/stores';

	let { class: className = '' }: { class?: string } = $props();

	const SAMPLE: TelemetryPreview = {
		event: 'instance_report',
		distinctId: '00000000-0000-0000-0000-000000000000',
		properties: {
			orchardVersion: '1.0.0',
			nodeVersion: '22.0.0',
			arch: 'amd64',
			users: 10,
			organizations: 4,
			projects: 12,
			deployments: 30,
			buildsSucceeded24h: 14,
			buildsFailed24h: 2,
			githubConfigured: true,
			emailConfigured: true,
			ssoConfigured: true
		}
	};

	let preview = $state<TelemetryPreview | null>(null);
	let failed = $state(false);

	async function load() {
		failed = false;
		try {
			preview = await telemetry.preview();
			failed = !preview;
		} catch {
			failed = true;
		}
	}

	onMount(load);
</script>

<DataPane data={preview} sample={SAMPLE} error={failed} label="Loading the report">
	{#snippet children(report)}
		<pre class="telemetry-payload {className}">{JSON.stringify(report, null, 2)}</pre>
	{/snippet}
	{#snippet errorMessage()}
		<EmptyState kind="error" size="sm" title="Couldn't load the report" onretry={load} />
	{/snippet}
</DataPane>

<style>
	.telemetry-payload {
		margin: 0;
		max-height: 16rem;
		overflow: auto;
		font-family: var(--font-mono);
		font-size: var(--text-micro);
		line-height: 1.55;
		text-align: left;
		white-space: pre;
	}
</style>
