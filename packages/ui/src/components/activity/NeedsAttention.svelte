<script lang="ts">
  import { depart, lift, reflow } from '../../motion/index';
  import { Calm } from '../data/chart-motion.svelte';
  import { ItemTile, Widget } from '../lists';
  import { arrivals, fold } from './motion.svelte';
  import type { NeedsAttentionProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let { items, title = 'Needs attention', arriving = [] }: NeedsAttentionProps = $props();

  const rise = arrivals();
  const calm = new Calm(() => items);
</script>

{#if items.length > 0}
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
    border-radius: calc(
      max(var(--radius-floor), var(--widget-r) - var(--widget-pad) + var(--space-2)) *
        var(--corner-scale)
    );
    corner-shape: var(--corner);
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
  }
  .reason {
    color: var(--status-error);
    font-size: var(--text-caption);
  }
  .reason--gone {
    color: var(--text-muted);
  }
</style>
