<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Input.svelte';
	import type { InputProps } from '@orchardlabs/ui/contracts';

	let { value = $bindable(''), element = $bindable(null), ...rest }: InputProps = $props();
</script>

<Library bind:value bind:element {...rest} />
