<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Textarea.svelte';
	import type { TextareaProps } from '@orchardlabs/ui/contracts';

	let { value = $bindable(''), ...rest }: TextareaProps = $props();
</script>

<Library bind:value {...rest} />
