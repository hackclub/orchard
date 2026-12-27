<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ThemePicker } from '@orchardlabs/ui';
	import { themeStore } from '$lib/stores/theme';

	let { presets = undefined }: { presets?: Snippet } = $props();

	const scheme = themeStore.scheme;
</script>

<ThemePicker
	mode={$themeStore.mode}
	presetId={$themeStore.presetId}
	spec={$themeStore.spec}
	scheme={$scheme}
	onmode={(mode) => themeStore.setMode(mode)}
	onpreset={(id) => themeStore.applyPreset(id)}
	onpreview={(spec) => themeStore.preview(spec)}
	onspec={(spec) => themeStore.setSpec(spec)}
	children={presets}
/>
