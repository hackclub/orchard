import { configureImages, configureOverlays } from '@orchardlabs/ui';
import { freezePage } from '@orchardlabs/ui/motion';
import { effectiveAnimationLevel } from '$lib/stores/preferences';
import { freezeWith, holdBackground } from '$lib/utils/motion.svelte';

configureImages({ proxy: (url) => `/asset-proxy?u=${encodeURIComponent(url)}` });
freezeWith(freezePage);
configureOverlays({ motionLevel: effectiveAnimationLevel, holdBackground });
