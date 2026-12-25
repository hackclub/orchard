<script lang="ts">
	import '../ui/overlay-motion';
	import ToastItem from '@orchardlabs/ui/components/overlays/ToastItem.svelte';
	import { toasts, toastLook, type Toast } from '$lib/stores/toast';

	let props: {
		toast: Toast;
		expand: 'top' | 'bottom';
		align: 'left' | 'center' | 'right';
		stackHovered: boolean;
	} = $props();
</script>

<ToastItem {...props} store={toasts} look={$toastLook} />
