<script lang="ts">
  import { ActivityGroup, ActivityRow, StatusDot } from '@orchardlabs/ui';
  import { Check, CircleX } from 'lucide-svelte';

  const live = { kind: 'success', label: 'Live', icon: Check } as const;
  const failed = { kind: 'error', label: 'Failed', icon: CircleX } as const;
</script>

<div class="w-full max-w-xs">
  <ActivityGroup label="Today">
    <ActivityRow title="Add gift cards" meta="main" time="4m ago">
      {#snippet tile()}<StatusDot meta={live} />{/snippet}
    </ActivityRow>
    <ActivityRow title="Retry webhooks" meta="retry" time="2h ago">
      {#snippet tile()}<StatusDot meta={failed} />{/snippet}
    </ActivityRow>
  </ActivityGroup>
</div>
