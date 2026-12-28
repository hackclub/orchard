<script lang="ts">
	import { onDestroy } from 'svelte';
	import { StepLogs } from '@orchardlabs/ui';
	import { apiFetch } from '$lib/stores';

	let {
		runId,
		stepOrder,
		running = false
	}: {
		runId: string;
		stepOrder: number;
		running?: boolean;
	} = $props();

	let logs = $state('');
	let loading = $state(false);
	let loaded = $state(false);
	let truncated = $state(false);
	let pollTimer: ReturnType<typeof setInterval> | null = null;

	async function fetchLogs() {
		if (loading) return;
		loading = true;
		try {
			const res = await apiFetch(`/apiv1/job-runs/${runId}/steps/${stepOrder}/logs`);
			if (res.ok) {
				const data = await res.json();
				logs = data.logs ?? '';
				truncated = Boolean(data.truncated);
				loaded = true;
			}
		} finally {
			loading = false;
		}
	}

	let wasRunning = false;
	$effect(() => {
		if (!loaded && !loading) fetchLogs().catch(() => {});
		if (running && !pollTimer) {
			pollTimer = setInterval(() => {
				fetchLogs().catch(() => {});
			}, 2000);
		} else if (!running && pollTimer) {
			clearInterval(pollTimer);
			pollTimer = null;
			if (wasRunning) fetchLogs().catch(() => {});
		}
		wasRunning = running;
	});

	onDestroy(() => {
		if (pollTimer) clearInterval(pollTimer);
	});
</script>

<StepLogs
	text={loaded ? logs : null}
	{running}
	{truncated}
	{loading}
	onrefresh={() => {
		fetchLogs().catch(() => {});
	}}
/>
