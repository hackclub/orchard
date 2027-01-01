import { capacityTone } from '@orchardlabs/ui';

export function limitTone(ratio: number | null | undefined): ReturnType<typeof capacityTone> {
	return ratio == null ? 'neutral' : capacityTone(ratio, 0.8, 1);
}
