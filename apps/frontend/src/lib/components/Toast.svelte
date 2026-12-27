<script lang="ts">
	import './ui/overlay-motion';
	import { ToastViewport } from '@orchardlabs/ui';
	import { toastLook } from '$lib/stores/toast';
</script>

<ToastViewport look={$toastLook} />
