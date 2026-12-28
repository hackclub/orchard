<script lang="ts">
  import { Button, List, ListRow, SectionTitle } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const POINTS = [
    { title: 'Just now', size: '4.2 GB' },
    { title: 'Today at 02:00', size: '4.2 GB' },
    { title: 'Yesterday at 02:00', size: '4.1 GB' }
  ];
  const points = $derived(turn % 2 ? POINTS : POINTS.slice(1));
</script>

<div class="grid w-full max-w-md gap-3">
  <SectionTitle title="Restore points" size="md" count={points.length}>
    {#snippet actions()}<Button size="sm">Back up now</Button>{/snippet}
  </SectionTitle>
  <List label="Restore points">
    {#each points as point (point.title)}
      <ListRow title={point.title} trailing={point.size} />
    {/each}
  </List>
</div>
