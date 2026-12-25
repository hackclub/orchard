<script lang="ts">
	import PageHeader from '@orchardlabs/ui/components/navigation/PageHeader.svelte';
	import type { PageHeaderProps } from '@orchardlabs/ui/contracts';

	let props: PageHeaderProps = $props();
</script>

<PageHeader collapse={false} {...props} class={['mb-6', props.class].filter(Boolean).join(' ')} />
