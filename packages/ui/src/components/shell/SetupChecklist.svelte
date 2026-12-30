<script lang="ts">
  import { Check, TriangleAlert } from 'lucide-svelte';
  import Card from '../content/Card.svelte';
  import Skeleton from '../content/Skeleton.svelte';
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
      <div class="tasks">
        <List inset={false}>
          {#each items as item (item.id)}
            {@const meta = metaOf(item)}
            <ListRow
              flush
              title={item.title}
              subtitle={item.detail}
              href={item.done ? undefined : item.href}
            >
              {#snippet leading()}
                <span class="mark mark--{meta.kind}" role="img" aria-label={meta.label}>
                  <span class="sign" class:sign--on={meta.kind === 'success'}>
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span class="sign" class:sign--on={meta.kind === 'warning'}>
                    <TriangleAlert size={12} strokeWidth={2.5} />
                  </span>
                </span>
              {/snippet}
            </ListRow>
          {/each}
        </List>
      </div>
    </Card>
  {/if}
</Swap>

<style>
  .tasks :global(.row) {
    --row-pad: var(--space-1);
  }
  .tasks :global(.row::before) {
    display: none;
  }
  .tasks :global(.row:has(.mark--success) > .face) {
    background: var(--control-fill);
    box-shadow: var(--depth-recessed);
  }
  .tasks :global(.row--interactive > .face) {
    background: var(--depth-sheen), var(--bg-raised);
    box-shadow: var(--depth-raised);
  }
  .tasks :global(.row--interactive > .face:active) {
    background: var(--bg-raised);
    box-shadow: var(--depth-pressed);
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--space-5);
    height: var(--space-5);
    border-radius: 50%;
    box-shadow: var(--depth-open);
    color: var(--bg-surface);
    transition: background-color var(--fade-long) var(--curve-out);
  }
  .sign {
    display: grid;
    grid-area: 1 / 1;
    opacity: 0;
    transform: scale(calc(1 - 0.2 * var(--motion-move)));
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop);
  }
  .sign--on {
    opacity: 1;
    transform: none;
  }
  .mark--success {
    background: var(--depth-gloss), var(--status-success-solid);
    box-shadow: var(--depth-solid);
  }
  .mark--warning {
    background: var(--depth-gloss), var(--status-warning-solid);
    box-shadow: var(--depth-solid);
  }
</style>
