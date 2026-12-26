<script lang="ts">
	import Library, {
		type SelectTriggerProps
	} from '@orchardlabs/ui/components/forms/SelectTrigger.svelte';

	let props: SelectTriggerProps = $props();
</script>

<Library {...props} />
