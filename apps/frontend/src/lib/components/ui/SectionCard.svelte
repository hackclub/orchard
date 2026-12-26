<script lang="ts">
	import Card from '@orchardlabs/ui/components/content/Card.svelte';
	import type { CardProps } from '@orchardlabs/ui/contracts';

	let { size = 'md', ...rest }: Omit<CardProps, 'href' | 'onclick' | 'padding'> = $props();
</script>

<Card {size} {...rest} />
