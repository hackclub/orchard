<script lang="ts">
  import { runStatus } from '../content/status';
  import type { JobRunMark, RunHistoryStripProps } from './types';

  let { runs, href = undefined, slots = 10 }: RunHistoryStripProps = $props();

  const ordered = $derived(runs.slice(0, slots).reverse());
  const empty = $derived(Math.max(0, slots - ordered.length));

  function toneOf({ status }: JobRunMark) {
    if (status === 'succeeded') return 'ok';
    if (status === 'failed' || status === 'timed_out') return 'fail';
    if (status === 'running' || status === 'pending') return 'live';
    return 'muted';
  }
  const name = (run: JobRunMark) => `Run #${run.number}, ${runStatus(run.status).label}`;
</script>

<ul class="strip" aria-label="Recent runs">
  {#each { length: empty } as _, i (i)}
    <li class="bar bar--empty" aria-hidden="true"></li>
  {/each}
  {#each ordered as run, i (run.id)}
    <li>
      {#if href}
        <a
          class="bar bar--{toneOf(run)}"
          style:--i={i}
          href={href(run)}
          title={name(run)}
          aria-label={name(run)}
        ></a>
      {:else}
        <span
          class="bar bar--{toneOf(run)}"
          style:--i={i}
          title={name(run)}
          role="img"
          aria-label={name(run)}
        ></span>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .strip {
    display: flex;
    align-items: center;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: block;
    flex-shrink: 0;
  }
  .bar {
    position: relative;
    display: block;
    width: 6px;
    height: 18px;
    border-radius: var(--radius-xs);
    transform-origin: bottom;
    transition: transform var(--dur-fast) ease;
    animation: bar-in 260ms var(--curve-out) calc(var(--i, 0) * 35ms) backwards;
  }
  a.bar::after {
    content: '';
    position: absolute;
    inset: -5px -2px;
  }
  a.bar:hover {
    transform: scaleY(1.2);
  }
  .bar--empty {
    border: 1px solid var(--border-default);
    background: var(--bg-sunken);
    animation: none;
  }
  .bar--ok {
    background: color-mix(in srgb, var(--job-done) 75%, var(--bg-surface));
  }
  .bar--fail {
    background: color-mix(in srgb, var(--status-error) 80%, var(--bg-surface));
  }
  .bar--live {
    background: var(--job-live);
  }
  .bar--muted {
    background: var(--border-default);
  }
  @keyframes bar-in {
    from {
      transform: scaleY(0.2);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(:where(html:not(.motion-full):not(.motion-reduce))) .bar {
      animation: none;
    }
    :global(:where(html:not(.motion-full))) a.bar:hover {
      transform: none;
    }
  }
</style>
