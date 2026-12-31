<script lang="ts">
	import { tip, Icon } from '@orchardlabs/ui';
	import type { Snippet } from 'svelte';
	import type { Icon as IconSource } from './types';

	type Item = {
		label: string;
		icon?: IconSource;
		href?: string;
		mono?: boolean;
		external?: boolean;
	};

	let { items, leading = undefined }: { items: Item[]; leading?: Snippet } = $props();
</script>

<div class="meta">
	{#if leading}{@render leading()}{/if}
	{#each items as item, i (i)}
		{@const Glyph = item.icon}
		{#if item.href}
			<a
				class="item item--link"
				href={item.href}
				target={item.external ? '_blank' : undefined}
				rel={item.external ? 'noopener noreferrer' : undefined}
			>
				{#if Glyph}<Icon icon={Glyph} text="footnote" />{/if}
				<span class="label" class:label--mono={item.mono} {@attach tip(() => item.label)}
					>{item.label}</span
				>
			</a>
		{:else}
			<span class="item">
				{#if Glyph}<Icon icon={Glyph} text="footnote" />{/if}
				<span class="label" class:label--mono={item.mono} {@attach tip(() => item.label)}
					>{item.label}</span
				>
			</span>
		{/if}
	{/each}
</div>

<style>
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--gap-related) var(--gap-card);
		min-width: 0;
		color: var(--text-muted);
		font-size: var(--text-callout);
	}
	.item {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
		max-width: 100%;
		color: inherit;
		text-decoration: none;
	}
	@media (hover: hover) and (pointer: fine) {
		.item--link:hover {
			color: var(--text-default);
		}
	}
	.item :global(svg) {
		flex-shrink: 0;
		color: var(--text-faint);
	}
	.label {
		min-width: 0;
		overflow-x: clip;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-box: trim-both cap alphabetic;
		padding-block: var(--space-1);
		margin-block: calc(var(--space-1) * -1);
	}
	.label--mono {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
	}
</style>
