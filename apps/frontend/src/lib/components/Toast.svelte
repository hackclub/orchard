<script lang="ts">
	import './ui/overlay-motion';
	import { ToastViewport } from '@orchardlabs/ui';
	import { toasts, toastLook } from '$lib/stores/toast';
</script>

<ToastViewport store={toasts} look={$toastLook} urgent={['error']} />
