<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Checkbox.svelte';
	import type { CheckboxProps } from '@orchardlabs/ui/contracts';

	let {
		checked = $bindable(false),
		indeterminate = $bindable(false),
		...rest
	}: CheckboxProps = $props();
</script>

<Library bind:checked bind:indeterminate {...rest} />
