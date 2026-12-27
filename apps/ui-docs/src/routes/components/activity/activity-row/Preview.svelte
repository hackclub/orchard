<script lang="ts">
  import { ActivityGroup, ActivityRow, StatusDot } from '@orchardlabs/ui';
  import { Check } from 'lucide-svelte';

  const live = { kind: 'success', label: 'Live', icon: Check } as const;
</script>

<div class="w-full max-w-xs">
  <ActivityGroup>
    <ActivityRow title="Add gift cards" meta="main, a1b2c3d" time="4m ago">
      {#snippet tile()}<StatusDot meta={live} />{/snippet}
    </ActivityRow>
  </ActivityGroup>
</div>
