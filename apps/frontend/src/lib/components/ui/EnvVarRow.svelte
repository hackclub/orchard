<script lang="ts">
	import { tip, Icon } from '@orchardlabs/ui';
	import type { Snippet } from 'svelte';
	import { Eye, EyeOff, Pencil } from '@lucide/svelte';
	import CopyButton from './CopyButton.svelte';

	let {
		name,
		value,
		secret = true,
		revealed = $bindable(false),
		onedit = undefined,
		badge = undefined,
		actions = undefined
	}: {
		name: string;
		value: string;
		secret?: boolean;
		revealed?: boolean;
		onedit?: () => void;
		badge?: Snippet;
		actions?: Snippet;
	} = $props();

	const masked = $derived(secret && !revealed);
	const empty = $derived(value === '');
</script>

<div class="env" role="listitem">
	<div class="key">
		<code class="name" {@attach tip(() => name)}>{name}</code>
		{#if badge}{@render badge()}{/if}
	</div>
	<div class="val" class:val--masked={masked}>
		{#if empty}
			<span class="layer layer--empty">Empty</span>
		{:else if secret}
			<span class="layer layer--dots" aria-hidden={!masked}>••••••••••••••••</span>
			<code
				class="layer layer--value"
				aria-hidden={masked}
				{@attach tip(() => (revealed ? value : undefined))}>{value}</code
			>
		{:else}
			<code class="layer layer--value" {@attach tip(() => value)}>{value}</code>
		{/if}
	</div>
	<div class="tools">
		{#if secret && !empty}
			<button
				type="button"
				class="tool"
				aria-label={revealed ? `Hide ${name}` : `Reveal ${name}`}
				aria-pressed={revealed}
				onclick={() => (revealed = !revealed)}
			>
				<span class="swap" class:swap--on={revealed}>
					<span class="icon icon--show"><Icon icon={Eye} text="footnote" /></span>
					<span class="icon icon--hide"><Icon icon={EyeOff} text="footnote" /></span>
				</span>
			</button>
		{/if}
		<CopyButton {value} label="Copy {name}" />
		{#if onedit}
			<button type="button" class="tool" aria-label="Edit {name}" onclick={onedit}>
				<Icon icon={Pencil} text="footnote" />
			</button>
		{/if}
		{#if actions}{@render actions()}{/if}
	</div>
</div>

<style>
	.env {
		display: grid;
		grid-template-columns: minmax(8rem, 2fr) minmax(0, 3fr) minmax(7.5rem, max-content);
		align-items: center;
		gap: var(--gap-card);
		min-height: var(--control-lg);
		padding: var(--space-1) var(--space-2) var(--space-1) var(--space-4);
		transition: background-color var(--fade-color) var(--curve-out);
	}
	.env:not(:first-child) {
		box-shadow: inset 0 1px 0 var(--border-default);
	}
	@media (hover: hover) and (pointer: fine) {
		.env:hover {
			background: var(--bg-hover);
		}
	}
	.key {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
	}
	.name {
		display: block;
		min-width: 0;
		overflow-x: clip;
		padding-block: var(--space-1);
		margin-block: calc(var(--space-1) * -1);
		font-family: inherit;
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-callout);
		line-height: var(--lh-body);
		font-weight: var(--weight-medium);
		color: var(--text-default);
		white-space: nowrap;
		text-overflow: ellipsis;
		text-box: trim-both cap alphabetic;
	}
	.val {
		display: grid;
		align-items: center;
		min-width: 0;
	}
	.layer {
		grid-area: 1 / 1;
		display: block;
		min-width: 0;
		overflow-x: clip;
		padding-block: var(--space-1);
		margin-block: calc(var(--space-1) * -1);
		font-family: var(--font-mono);
		font-size: var(--text-callout);
		line-height: var(--lh-body);
		white-space: nowrap;
		text-overflow: ellipsis;
		text-box: trim-both cap alphabetic;
		transition:
			opacity var(--fade-in) var(--curve-out),
			transform var(--spring-glide-duration) var(--spring-glide);
	}
	.layer--value {
		color: var(--text-muted);
	}
	.layer--dots {
		color: var(--text-faint);
		letter-spacing: var(--track-caps);
		user-select: none;
		opacity: 0;
		transform: translateY(0.25rem);
	}
	.layer--empty {
		font-family: inherit;
		font-style: italic;
		color: var(--text-faint);
	}
	.val--masked .layer--dots {
		opacity: 1;
		transform: none;
	}
	.val--masked .layer--value {
		opacity: 0;
		transform: translateY(-0.25rem);
		user-select: none;
	}
	.tools {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: var(--space-1);
	}
	.tool {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0;
		border: none;
		border-radius: calc(var(--radius-sm) * var(--corner-scale));
		corner-shape: var(--corner);
		background: none;
		color: var(--text-muted);
		cursor: pointer;
		transition:
			background-color var(--fade-color) var(--curve-out),
			color var(--fade-color) var(--curve-out);
	}
	@media (hover: hover) and (pointer: fine) {
		.tool:hover {
			background: var(--bg-active);
			color: var(--text-default);
		}
	}
	@media (hover: hover) and (pointer: fine) {
		.env :global(.copy:hover) {
			background: var(--bg-active);
		}
	}
	.swap {
		display: grid;
	}
	.icon {
		grid-area: 1 / 1;
		display: flex;
		transition:
			opacity var(--fade-in) var(--curve-out),
			transform var(--spring-pop-duration) var(--spring-pop);
	}
	.icon--hide {
		opacity: 0;
		transform: scale(0.6);
	}
	.swap--on .icon--show {
		opacity: 0;
		transform: scale(0.6);
	}
	.swap--on .icon--hide {
		opacity: 1;
		transform: none;
	}
</style>
