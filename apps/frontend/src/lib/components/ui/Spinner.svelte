<script lang="ts">
	import Spinner from '@orchardlabs/ui/components/content/Spinner.svelte';
	import type { SpinnerProps } from '@orchardlabs/ui/contracts';

	let props: SpinnerProps = $props();
</script>

<Spinner {...props} />
