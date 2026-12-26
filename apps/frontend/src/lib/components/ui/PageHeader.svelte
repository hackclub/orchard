<script lang="ts">
	import PageHeader from '@orchardlabs/ui/components/navigation/PageHeader.svelte';
	import type { PageHeaderProps } from '@orchardlabs/ui/contracts';
	import StatusBadge from './StatusBadge.svelte';
	import type { StatusMeta } from './status';

	let props: Omit<PageHeaderProps, 'status'> & { status?: StatusMeta } = $props();
</script>

{#snippet badge()}{#if props.status}<StatusBadge meta={props.status} />{/if}{/snippet}

<PageHeader
	collapse={false}
	{badge}
	{...props}
	class={['mb-6', props.class].filter(Boolean).join(' ')}
/>
