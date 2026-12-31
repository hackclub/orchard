<script lang="ts">
	import '$lib/components/ui/overlay-motion';
	import type { Snippet } from 'svelte';
	import { AlertTriangle, Trash2 } from '@lucide/svelte';
	import { ConfirmDialog, ToneTile, Icon } from '@orchardlabs/ui';

	interface Props {
		open: boolean;
		title: string;
		description: string;
		html?: boolean;
		confirmLabel?: string;
		cancelLabel?: string;
		danger?: boolean;
		confirmText?: string | null;
		onconfirm: () => void;
		oncancel: () => void;
		children?: Snippet;
	}

	let {
		open = $bindable(false),
		description,
		html = false,
		danger = true,
		...rest
	}: Props = $props();

	const Glyph = $derived(danger ? Trash2 : AlertTriangle);
</script>

{#snippet media()}
	<ToneTile tone={danger ? 'error' : 'warning'} size={44}
		><Icon icon={Glyph} text="title-3" weight="regular" /></ToneTile
	>
{/snippet}

{#snippet markup()}
	<p>{@html description}</p>
{/snippet}

<ConfirmDialog bind:open {...rest} {danger} {media} description={html ? markup : description} />
