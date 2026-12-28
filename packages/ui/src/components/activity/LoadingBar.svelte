<script lang="ts">
  import { shareOf } from '../content/share.svelte';
  import Track from '../content/Track.svelte';
  import TrackHead from '../content/TrackHead.svelte';
  import type { LoadingBarProps } from './types';

  let {
    value = null,
    label = undefined,
    labelHidden = false,
    detail = undefined,
    tone = 'neutral',
    delay = 300,
    class: className = ''
  }: LoadingBarProps = $props();

  let shown = $state(false);

  $effect(() => {
    const timer = setTimeout(() => (shown = true), delay);
    return () => clearTimeout(timer);
  });

  const share = $derived(value == null ? null : shareOf(value));
  const failed = $derived(tone === 'error');
  const busy = $derived(!failed && (share === null || share < 1));
</script>

<div
  class="ui-loadbar {className}"
  class:ui-loadbar--shown={shown}
  role="progressbar"
  aria-label={label ?? 'Loading'}
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={share === null ? undefined : Math.round(share * 100)}
  aria-valuetext={share === null ? undefined : detail}
  aria-busy={busy}
>
  <TrackHead label={labelHidden ? undefined : label} detail={share === null ? undefined : detail} />
  <Track value={failed ? (share ?? 0) : share} {tone} working={busy} />
</div>

<style>
  .ui-loadbar {
    display: flex;
    flex-direction: column;
    gap: var(--gap-hint);
    width: 100%;
    min-width: 0;
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .ui-loadbar--shown {
    opacity: 1;
  }
</style>
