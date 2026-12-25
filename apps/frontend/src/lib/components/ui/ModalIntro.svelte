<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DialogIntro } from '@orchardlabs/ui';
	import ToneTile from './ToneTile.svelte';
	import type { StatusKind } from './status';
	import type { Icon } from './types';

	let {
		icon = undefined,
		mark = undefined,
		tone = 'accent',
		solid = false,
		...rest
	}: {
		id?: string;
		icon?: Icon;
		mark?: Snippet;
		tone?: StatusKind | 'accent';
		solid?: boolean;
		title: string;
		description?: string;
		children?: Snippet;
	} = $props();

	const Glyph = $derived(icon);
</script>

{#snippet media()}
	{#if mark}
		<ToneTile {tone} size={44}>{@render mark()}</ToneTile>
	{:else if Glyph}
		<ToneTile {tone} {solid} size={44}><Glyph size={20} strokeWidth={solid ? 2.25 : 2} /></ToneTile>
	{/if}
{/snippet}

<DialogIntro {...rest} {tone} media={mark || Glyph ? media : undefined} />
