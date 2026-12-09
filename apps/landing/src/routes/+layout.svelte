<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { startAnalytics } from '$lib/analytics';
	import allo from '$lib/assets/fonts/Allo/Allo-Variable.woff2?url';

	let { children } = $props();

	onMount(startAnalytics);
</script>

<svelte:head>
	<link rel="preload" href={allo} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

{@render children()}
