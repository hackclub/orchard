import { configureOverlays } from '@orchardlabs/ui';
import { effectiveAnimationLevel } from '$lib/stores/preferences';
import { holdBackground } from '$lib/utils/motion.svelte';

configureOverlays({ motionLevel: effectiveAnimationLevel, holdBackground });
