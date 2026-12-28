<script lang="ts">
  import { Button, EmptyState, List, ListRow } from '@orchardlabs/ui';
  import { CalendarClock } from 'lucide-svelte';

  let { turn }: { turn: number } = $props();

  const empty = $derived(turn % 2 === 0);
</script>

{#if empty}
  <EmptyState title="No jobs" description="Jobs you schedule show up here.">
    {#snippet icon()}<CalendarClock size={24} />{/snippet}
    <Button variant="primary">Schedule job</Button>
  </EmptyState>
{:else}
  <div class="w-full max-w-xs">
    <List label="Jobs"><ListRow title="weekly-digest" trailing="Fridays at 14:00" /></List>
  </div>
{/if}
