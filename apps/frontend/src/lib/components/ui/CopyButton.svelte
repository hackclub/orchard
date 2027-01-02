<script lang="ts">
	import { Icon } from '@orchardlabs/ui';
	import { Check, Copy } from '@lucide/svelte';

	let { value, label = 'Copy' }: { value: string; label?: string } = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		await navigator.clipboard.writeText(value);
		copied = true;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1400);
	}
</script>

<button
	type="button"
	class="copy"
	class:copy--done={copied}
	aria-label={copied ? 'Copied' : label}
	onclick={copy}
>
	<span class="icon icon--copy"><Icon icon={Copy} text="footnote" /></span>
	<span class="icon icon--check"><Icon icon={Check} text="footnote" /></span>
</button>

<style>
	.copy {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex-shrink: 0;
		width: 1.75rem;
		height: 1.75rem;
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
		.copy:hover {
			background: var(--bg-hover);
			color: var(--text-default);
		}
	}
	.icon {
		grid-area: 1 / 1;
		display: flex;
		transition:
			opacity var(--fade-in) var(--curve-out),
			transform var(--spring-pop-duration) var(--spring-pop);
	}
	.icon--check {
		color: var(--status-success);
		opacity: 0;
		transform: scale(0.5);
	}
	.copy--done .icon--copy {
		opacity: 0;
		transform: scale(0.5);
	}
	.copy--done .icon--check {
		opacity: 1;
		transform: none;
	}
</style>
