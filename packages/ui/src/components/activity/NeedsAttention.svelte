<script lang="ts">
  import { depart, lift, reflow } from '../../motion/index';
  import { Calm } from '../data/chart-motion.svelte';
  import { ItemTile, Widget } from '../lists';
  import { arrivals, fold } from './motion.svelte';
  import type { NeedsAttentionProps } from './types';
  import { tip } from '../overlays/tip.svelte';
  import Alert from '../content/Alert.svelte';

  let {
    items,
    title = 'Needs attention',
    arriving = [],
    compact = false,
    actions = undefined
  }: NeedsAttentionProps = $props();

  const rise = arrivals();
  const calm = new Calm(() => items);
</script>

{#if compact && items.length > 0}
  <Alert tone="error" {actions}>
    <ul class="strip" aria-label={title}>
      {#each items as item (item.id)}
        <li class="entry">
          <a class="link" data-attention={item.id} href={item.href}>
            <span class="link-name" {@attach tip(() => item.title)}>{item.title}</span>
            {#if item.reason}<span class="link-reason">{item.reason}</span>{/if}
          </a>
        </li>
      {/each}
    </ul>
  </Alert>
{:else if items.length > 0}
  <div class="fold" transition:fold>
    <Widget {title}>
      <div class="rows" {@attach reflow()} {@attach calm.watch}>
        {#each calm.shown as item (item.id)}
          {@const gone = calm.gone(item.id)}
          <a
            class="row"
            class:row--arriving={arriving.includes(item.id)}
            data-attention={item.id}
            href={item.href}
            aria-disabled={gone ? 'true' : undefined}
            onclick={(event) => gone && event.preventDefault()}
            out:depart
            {@attach lift('row')}
            {@attach rise(() => arriving.includes(item.id))}
          >
            <ItemTile icon={item.icon} image={item.image} />
            <span class="text">
              <span class="name" {@attach tip(() => item.title)}>{item.title}</span>
              {#if gone}<span class="reason reason--gone">No longer needs attention</span
                >{:else if item.reason}<span class="reason" {@attach tip(() => item.reason)}
                  >{item.reason}</span
                >{/if}
            </span>
          </a>
        {/each}
      </div>
    </Widget>
  </div>
{/if}

<style>
  .strip {
    --target: 2.75rem;
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--gap-field);
    min-width: 0;
    margin: calc((var(--lh-body) - var(--target)) / 2) 0;
    padding: 0;
    list-style: none;
  }
  .entry {
    display: flex;
    min-width: 0;
    max-width: 100%;
  }
  .link {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    align-content: center;
    gap: 0 var(--gap-related);
    min-width: 0;
    max-width: 100%;
    min-height: var(--target);
    border-radius: var(--radius-control-sm);
    color: var(--text-muted);
    text-decoration: none;
  }
  .link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-offset) - var(--space-2));
  }
  .link-name {
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .link-reason {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  @media (hover: hover) and (pointer: fine) {
    .link:hover .link-name {
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  }
  .rows {
    display: flex;
    flex-direction: column;
    margin: 0 calc(var(--space-2) * -1) calc(var(--space-2) * -1);
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    padding: var(--space-2);
    border-radius: max(var(--radius-floor), var(--widget-r) - var(--widget-pad) + var(--space-2));
    corner-shape: var(--corner-capsule);
    color: inherit;
    text-decoration: none;
  }
  .row--arriving {
    opacity: 0;
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--gap-related);
    min-width: 0;
  }
  .name,
  .reason {
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
    text-box: trim-both cap alphabetic;
    padding-block: 0.3em;
    margin-block: -0.3em;
  }
  .name {
    font-size: var(--text-body);
    font-weight: var(--weight-medium);
  }
  .reason {
    color: var(--status-error);
    font-size: var(--text-caption);
  }
  .reason--gone {
    color: var(--text-muted);
  }
</style>
