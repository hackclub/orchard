<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Check, TriangleAlert } from '@lucide/svelte';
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

  const SAMPLE: SetupChecklistItem[] = ['Connect a source', 'Add a domain', 'Invite the team'].map(
    (title, i) => ({
      id: String(i),
      title,
      detail: 'One step before the first deploy',
      done: true,
      severity: 'normal'
    })
  );
</script>

{#snippet card(items: readonly SetupChecklistItem[], title: string, description?: string)}
  <Card size="md" {title} {description}>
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
                  <Icon icon={Check} text="micro" weight="display" />
                </span>
                <span class="sign" class:sign--on={meta.kind === 'warning'}>
                  <Icon icon={TriangleAlert} text="micro" weight="semibold" />
                </span>
              </span>
            {/snippet}
          </ListRow>
        {/each}
      </List>
    </div>
  </Card>
{/snippet}

<Swap key={loading}>
  {#if loading}
    <Skeleton>{@render card(SAMPLE, 'Things left to set up', description)}</Skeleton>
  {:else if items.length > 0}
    {@render card(items, title, left === 0 ? undefined : description)}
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
  }
  .tasks :global(.row--interactive > .face) {
    background: var(--bg-raised);
    box-shadow: var(--shadow-raised);
  }
  .tasks :global(.row--interactive > .face:active) {
    background: var(--bg-raised);
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--space-5);
    height: var(--space-5);
    border-radius: 50%;
    box-shadow: var(--ring-open);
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
    background: var(--status-success-solid);
  }
  .mark--warning {
    background: var(--status-warning-solid);
  }
</style>
