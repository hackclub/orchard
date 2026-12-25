<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Button.svelte';
	import type { ButtonProps } from '@orchardlabs/ui/contracts';

	let props: ButtonProps = $props();
</script>

<Library {...props} />
