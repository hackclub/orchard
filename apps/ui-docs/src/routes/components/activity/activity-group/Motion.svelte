<script lang="ts">
  import { ActivityGroup, ActivityRow, StatusDot } from '@orchardlabs/ui';
  import { Check, CircleX } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const live = { kind: 'success', label: 'Live', icon: Check } as const;
  const failed = { kind: 'error', label: 'Failed', icon: CircleX } as const;
  const ROWS = [
    { title: 'Fix the install steps', meta: 'main', time: 'Just now', status: live },
    { title: 'Add gift cards', meta: 'main', time: '4m ago', status: live },
    { title: 'Retry webhooks', meta: 'retry', time: '2h ago', status: failed }
  ];
  const rows = $derived(turn % 2 ? ROWS : ROWS.slice(1));
</script>

<div class="w-full max-w-xs">
  <ActivityGroup label="Today">
    {#each rows as { status, ...row } (row.title)}
      <ActivityRow {...row}>
        {#snippet tile()}<StatusDot meta={status} />{/snippet}
      </ActivityRow>
    {/each}
  </ActivityGroup>
</div>
