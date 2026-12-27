<script lang="ts">
	import { Notifier, type LiveActivity, type RecentNote } from '@orchardlabs/ui';
	import { projectMark } from '$lib/components/patterns/ProjectMark.svelte';
	import { phaseTone, withTones } from '$lib/components/patterns/phases';
	import { activity } from '$lib/stores/activity';
	import { toasts } from '$lib/stores/toast';

	let { offsetLeft = 0, onopen }: { offsetLeft?: number; onopen?: (id: string) => void } = $props();

	const activities = $derived(
		$activity.map((run): LiveActivity => ({
			id: run.id,
			title: run.app,
			context: run.project,
			image: run.projectIcon,
			status: run.status,
			phase: run.phase,
			tone: phaseTone(run.phaseId),
			progress: run.progress,
			result: run.title,
			message: run.message,
			detail: run.detail,
			phases: withTones(run.phases),
			startedAt: run.startedAt,
			finishedAt: run.finishedAt
		}))
	);

	const seen = new Set<string>();
	let recent = $state.raw<RecentNote[]>([]);

	function note(id: string, title: string, tone: RecentNote['tone']) {
		if (seen.has(id)) return;
		seen.add(id);
		recent = [{ id, title, tone, at: Date.now() }, ...recent].slice(0, 4);
	}

	$effect(() =>
		toasts.subscribe((list) => {
			for (const toast of list)
				if (toast.color !== 'loading') note(`toast-${toast.id}`, toast.title, toast.color);
		})
	);
	$effect(() =>
		activity.subscribe((list) => {
			for (const run of list) {
				if (run.status === 'running') continue;
				const word = run.status === 'success' ? 'deployed' : 'failed';
				note(`run-${run.id}`, run.title ?? `${run.app} ${word}`, run.status);
			}
		})
	);
</script>

<Notifier
	{activities}
	{recent}
	{offsetLeft}
	{onopen}
	labels={{ success: 'Deployed' }}
	mark={projectMark}
	ondismiss={activity.dismiss}
/>
