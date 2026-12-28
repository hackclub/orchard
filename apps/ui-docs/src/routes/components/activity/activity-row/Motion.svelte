<script lang="ts">
  import { ActivityGroup, ActivityRow, StatusDot } from '@orchardlabs/ui';
  import { Check, Loader } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const live = { kind: 'success', label: 'Live', icon: Check } as const;
  const busy = { kind: 'progress', label: 'Building', icon: Loader, pulse: true } as const;
</script>

<div class="w-full max-w-xs">
  <ActivityGroup>
    <ActivityRow title="Add gift cards" meta="main, a1b2c3d" time="4m ago">
      {#snippet tile()}<StatusDot meta={turn % 2 ? busy : live} />{/snippet}
    </ActivityRow>
  </ActivityGroup>
</div>
