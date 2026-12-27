import type { IslandTone, StatusMeta } from '@orchardlabs/ui';
import { Check, CircleX, Loader } from 'lucide-svelte';

export const META: Record<IslandTone, StatusMeta> = {
  ok: { kind: 'success', label: 'Ready', icon: Check },
  warn: { kind: 'warning', label: 'Starting', icon: Loader },
  bad: { kind: 'error', label: 'Crashing', icon: CircleX }
};
