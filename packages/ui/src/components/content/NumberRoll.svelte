<script lang="ts">
  import type { TransitionConfig } from 'svelte/transition';
  import { motionLevel, springProgress } from '../../motion';
  import { FADE, tempo } from '../../tokens/springs';

  let { value, label = undefined }: { value: string; label?: string } = $props();

  const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const isDigit = (ch: string) => ch >= '0' && ch <= '9';
  const chars = $derived([...value].reverse());

  function digit(node: HTMLElement): TransitionConfig {
    const level = motionLevel();
    if (level === 'off') return { duration: 0 };
    if (level === 'reduced') return { duration: FADE.in * tempo(), css: (t) => `opacity: ${t}` };
    const { width } = node.getBoundingClientRect();
    const spring = springProgress('glide');
    return {
      duration: spring.duration,
      css: (t) => {
        const at = spring.at(t * spring.duration);
        return `width: ${(width * at).toFixed(2)}px; opacity: ${Math.min(1, at).toFixed(3)}`;
      }
    };
  }
</script>

<span class="roll" aria-label={label ?? value} role="img">
  {#each chars as ch, i (i)}
    <span
      class="slot"
      class:slot--digit={isDigit(ch)}
      aria-hidden="true"
      style:order={-i}
      in:digit
      out:digit
    >
      {#if isDigit(ch)}
        <span class="strip" style:--n={+ch} style:--i={Math.min(i, 5)}>
          {#each DIGITS as d (d)}<span class="digit">{d}</span>{/each}
        </span>
      {:else}
        <span class="glyph">{ch}</span>
      {/if}
    </span>
  {/each}
</span>

<style>
  .roll {
    display: inline-flex;
    height: 1.2em;
    line-height: 1.2em;
    vertical-align: -0.04em;
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .slot {
    display: inline-block;
    height: 1.2em;
    overflow: hidden;
  }
  .slot--digit {
    mask-image: linear-gradient(transparent, black 22%, black 78%, transparent);
  }
  .strip {
    display: flex;
    flex-direction: column;
    transform: translateY(calc(var(--n) * -1.2em));
    transition: transform calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop)
      calc(var(--i) * 30ms * var(--tempo) * var(--motion-move));
  }
  .digit {
    display: block;
    height: 1.2em;
    text-align: center;
  }
  .glyph {
    white-space: pre;
  }
</style>
