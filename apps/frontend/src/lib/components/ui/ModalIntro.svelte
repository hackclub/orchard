<script lang="ts">
	import type { Snippet } from 'svelte';
	import { DialogIntro, ToneTile, Icon } from '@orchardlabs/ui';
	import type { StatusKind } from './status';
	import type { Icon as IconSource } from './types';

	let {
		icon = undefined,
		mark = undefined,
		tone = 'accent',
		solid = false,
		...rest
	}: {
		id?: string;
		icon?: IconSource;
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
		<ToneTile {tone} {solid} size={44}>
			<Icon icon={Glyph} size={20} weight={solid ? 'medium' : 'regular'} />
		</ToneTile>
	{/if}
{/snippet}

<DialogIntro {...rest} {tone} media={mark || Glyph ? media : undefined} />
