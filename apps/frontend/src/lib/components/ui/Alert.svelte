<script lang="ts">
	import Alert from '@orchardlabs/ui/components/content/Alert.svelte';
	import type { AlertProps } from '@orchardlabs/ui/contracts';

	let props: AlertProps = $props();
</script>

<Alert {...props} />
