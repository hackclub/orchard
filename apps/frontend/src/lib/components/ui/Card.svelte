<script lang="ts">
	import Card from '@orchardlabs/ui/components/content/Card.svelte';
	import type { CardProps } from '@orchardlabs/ui/contracts';

	let props: Pick<CardProps, 'href' | 'onclick' | 'padding' | 'class' | 'children'> = $props();
</script>

<Card {...props} />
