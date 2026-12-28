<script lang="ts">
  import Card from '../content/Card.svelte';
  import Skeleton from '../content/Skeleton.svelte';
  import StatusDot from '../content/StatusDot.svelte';
  import { statusMeta } from '../content/status';
  import List from '../lists/List.svelte';
  import ListRow from '../lists/ListRow.svelte';
  import Swap from './Swap.svelte';
  import type { SetupChecklistItem, SetupChecklistProps } from './types';

  let {
    items,
    loading = false,
    description = undefined,
    doneTitle = 'Everything is set up'
  }: SetupChecklistProps = $props();

  const left = $derived(items.filter((item) => !item.done).length);
  const title = $derived(
    left === 0 ? doneTitle : `${left} of ${items.length} things left to set up`
  );

  function metaOf(item: SetupChecklistItem) {
    if (item.done) return statusMeta('success', 'Done');
    if (item.severity === 'warning') return statusMeta('warning', 'Needs attention');
    return statusMeta('neutral', 'To do');
  }
</script>

<Swap key={loading}>
  {#if loading}
    <Skeleton height="11rem" />
  {:else if items.length > 0}
    <Card size="md" {title} description={left === 0 ? undefined : description}>
      <List inset={false}>
        {#each items as item (item.id)}
          {@const meta = metaOf(item)}
          <ListRow
            flush
            title={item.title}
            subtitle={item.detail}
            href={item.done ? undefined : item.href}
          >
            {#snippet leading()}<StatusDot {meta} label={meta.label} />{/snippet}
          </ListRow>
        {/each}
      </List>
    </Card>
  {/if}
</Swap>
