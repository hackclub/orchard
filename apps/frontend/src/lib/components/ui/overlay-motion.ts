import { configureImages, configureOverlays } from '@orchardlabs/ui';
import { effectiveAnimationLevel } from '$lib/stores/preferences';
import { holdBackground } from '$lib/utils/motion.svelte';

configureImages({ proxy: (url) => `/asset-proxy?u=${encodeURIComponent(url)}` });
configureOverlays({ motionLevel: effectiveAnimationLevel, holdBackground });
