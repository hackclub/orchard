<script lang="ts" module>
  export type View = 'loading' | 'loaded' | 'empty' | 'error';
  export const VIEWS = [
    { value: 'loading', label: 'Loading' },
    { value: 'loaded', label: 'Loaded' },
    { value: 'empty', label: 'Empty' },
    { value: 'error', label: 'Error' }
  ];
</script>

<script lang="ts">
  import { type Snippet } from 'svelte';
  import { EmptyState, SegmentedControl, Skeleton } from '@orchardlabs/ui';

  let {
    title,
    height,
    all,
    turn,
    own = [],
    icon = undefined,
    nothing,
    create = undefined,
    content
  }: {
    title: string;
    height: string;
    all: View;
    turn: number;
    own?: View[];
    icon?: Snippet;
    nothing: string;
    create?: Snippet;
    content: Snippet<[View, () => void]>;
  } = $props();

  let picked = $state<{ turn: number; view: View }>();
  const view = $derived(picked && picked.turn === turn ? picked.view : all);

  const show = (next: View) => (picked = { turn, view: next });
  const retry = () => show('loaded');
</script>

<section class="demo" aria-label={title} data-demo={title} data-view={view}>
  <div class="head">
    <h3 class="text-headline text-fg">{title}</h3>
    <SegmentedControl
      size="sm"
      label="{title} state"
      options={VIEWS}
      value={view}
      onchange={(next) => show(next as View)}
    />
  </div>
  <div class="stage" style:--stage-h={height} aria-busy={view === 'loading'}>
    {#if own.includes(view)}
      {@render content(view, retry)}
    {:else if view === 'loading'}
      <Skeleton>{@render content('loading', retry)}</Skeleton>
    {:else if view === 'loaded'}
      <div>{@render content('loaded', retry)}</div>
    {:else if view === 'empty'}
      <div class="middle">
        <EmptyState title={nothing} {icon}>{@render create?.()}</EmptyState>
      </div>
    {:else}
      <div class="middle">
        <EmptyState
          kind="error"
          title="Couldn't load {title.toLowerCase()}"
          description="The server didn't answer."
          onretry={retry}
        />
      </div>
    {/if}
  </div>
</section>

<style>
  .demo {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-row);
    min-width: 0;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
  }
  .stage {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    height: var(--stage-h);
    min-width: 0;
  }
  .middle {
    display: grid;
    height: var(--stage-h);
    place-items: center;
  }
</style>
