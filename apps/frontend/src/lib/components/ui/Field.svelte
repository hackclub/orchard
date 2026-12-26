<script lang="ts">
	import Library from '@orchardlabs/ui/components/forms/Field.svelte';
	import type { FieldProps } from '@orchardlabs/ui/contracts';

	let props: FieldProps = $props();
</script>

<Library {...props} />
