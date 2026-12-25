<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Kbd.svelte';
	import type { KbdProps } from '@orchardlabs/ui/contracts';

	let props: KbdProps = $props();
</script>

<Library {...props} />
