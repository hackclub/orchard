<script lang="ts">
	import { onDestroy } from 'svelte';
	import { EmptyState, StepLogs } from '@orchardlabs/ui';
	import { apiFetch } from '$lib/stores';
	import { logDisplaySignature } from '$lib/stores/log-display.svelte';
	import { formatLogText, formatLogTime } from '$lib/utils/format';
	import { filledLines } from '$lib/utils/log-lines';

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
	let failed = $state(false);
	let truncated = $state(false);
	let pollTimer: ReturnType<typeof setInterval> | null = null;

	async function fetchLogs() {
		if (loading) return;
		loading = true;
		try {
			const res = await apiFetch(`/apiv1/job-runs/${runId}/steps/${stepOrder}/logs`);
			if (!res.ok) throw new Error();
			const data = await res.json();
			logs = data.logs ?? '';
			truncated = Boolean(data.truncated);
			loaded = true;
			failed = false;
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	const output = $derived(filledLines(logs).join('\n'));
	const formatTime = $derived.by(() => {
		logDisplaySignature();
		return (time: number) => formatLogTime(time);
	});
	const formatText = $derived.by(() => {
		logDisplaySignature();
		return (text: string) => formatLogText(text);
	});

	let wasRunning = false;
	$effect(() => {
		if (!loaded && !loading && !failed) fetchLogs();
		if (running && !pollTimer) {
			pollTimer = setInterval(() => {
				fetchLogs();
			}, 2000);
		} else if (!running && pollTimer) {
			clearInterval(pollTimer);
			pollTimer = null;
			if (wasRunning) fetchLogs();
		}
		wasRunning = running;
	});

	onDestroy(() => {
		if (pollTimer) clearInterval(pollTimer);
	});
</script>

{#if failed && !loaded}
	<EmptyState
		kind="error"
		size="sm"
		title="Couldn't load this output"
		onretry={() => (failed = false)}
	/>
{:else}
	<StepLogs
		text={loaded ? output : null}
		{formatTime}
		{formatText}
		{running}
		{truncated}
		{loading}
		onrefresh={() => {
			fetchLogs();
		}}
	/>
{/if}
