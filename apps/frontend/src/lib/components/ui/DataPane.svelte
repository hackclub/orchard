<script lang="ts" generics="T">
	import { EmptyState, Skeleton } from '@orchardlabs/ui';
	import type { Snippet } from 'svelte';

	let {
		data = undefined,
		sample = undefined,
		loading = false,
		empty = false,
		error = undefined,
		label = 'Loading',
		onreveal = undefined,
		children = undefined,
		emptyMessage = undefined,
		errorMessage = undefined,
		class: className = '',
		style = undefined
	}: {
		data?: T | null | PromiseLike<T>;
		sample?: T;
		loading?: boolean;
		empty?: boolean;
		error?: unknown;
		label?: string;
		onreveal?: () => void;
		children?: Snippet<[T]>;
		emptyMessage?: Snippet;
		errorMessage?: Snippet<[unknown]>;
		class?: string;
		style?: string;
	} = $props();

	type Settled = { from: unknown; value?: T; error?: unknown };

	const waits = (value: unknown): value is PromiseLike<T> =>
		typeof (value as PromiseLike<T> | null)?.then === 'function';

	let settled = $state.raw<Settled>();

	$effect(() => {
		const source = data;
		if (!waits(source)) return;
		source.then(
			(value) => {
				if (data === source) settled = { from: source, value };
			},
			(reason) => {
				if (data === source) settled = { from: source, error: reason };
			}
		);
	});

	const landed = $derived(settled?.from === data ? settled : undefined);
	const value = $derived(waits(data) ? landed?.value : data);
	const failure = $derived(error ?? landed?.error);
	const waiting = $derived(
		!failure && !empty && (loading || value === null || value === undefined)
	);

	let waited = false;
	$effect(() => {
		if (waited && !waiting && !failure) onreveal?.();
		waited = waiting;
	});
</script>

<div class={className} {style} aria-busy={waiting}>
	{#if failure}
		{#if errorMessage}{@render errorMessage(failure)}{:else}<EmptyState
				kind="error"
				title="Couldn't load this"
				description={failure instanceof Error ? failure.message : undefined}
			/>{/if}
	{:else if waiting}
		<span class="sr-only" role="status">{label}</span>
		{#if sample !== undefined}<Skeleton>{@render children?.(sample)}</Skeleton>{:else}<Skeleton
			/>{/if}
	{:else if empty && emptyMessage}
		{@render emptyMessage()}
	{:else if value !== null && value !== undefined}
		{@render children?.(value)}
	{/if}
</div>
