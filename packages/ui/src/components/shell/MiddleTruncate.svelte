<script lang="ts">
  import { hint, isTruncated } from '../navigation/hint';
  import type { MiddleTruncateProps } from './types';

  let { text, tail = 8, mono = false, side = 'top' }: MiddleTruncateProps = $props();

  const splitter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const parts = $derived([...splitter.segment(text)].map((part) => part.segment));
  const cut = $derived(parts.length > tail * 2 ? parts.length - tail : parts.length);
  const head = $derived(parts.slice(0, cut).join(''));
  const end = $derived(parts.slice(cut).join(''));

  let front = $state<HTMLElement>();
  const full = () => (front && isTruncated(front) ? text : null);
</script>

<span class="mt" class:mt--mono={mono} {@attach hint(full, side)}
  ><span class="head" bind:this={front} data-allow-clip>{head}</span>{#if end}<span class="end"
      >{end}</span
    >{/if}</span
>

<style>
  .mt {
    display: inline-flex;
    vertical-align: top;
    min-width: 0;
    max-width: 100%;
    white-space: nowrap;
  }
  .mt--mono {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .head {
    overflow: hidden;
    white-space: pre;
    text-overflow: ellipsis;
    min-width: 0;
  }
  .end {
    flex-shrink: 0;
    white-space: pre;
  }
</style>
