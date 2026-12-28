<script lang="ts">
  import { untrack } from 'svelte';
  import type { TransitionConfig } from 'svelte/transition';
  import { motionLevel, springProgress } from '../../motion';
  import { FADE, STAGGER, tempo } from '../../tokens/springs';

  let { value, label = undefined }: { value: string; label?: string } = $props();

  const ROLLS = /^[\d\s.,:%+\-−/$€£a-z]{1,16}$/i;
  const rolls = $derived(ROLLS.test(value) && /\d/.test(value));
  const chars = $derived(
    rolls ? [...value].reverse().map((ch, i) => ({ id: `${i}${ch}`, ch, i })) : []
  );

  const partsOf = (text: string) =>
    (text.replaceAll(',', '').match(/\d+(\.\d+)?/g) ?? []).map(Number);

  function direction(from: number[], to: number[]) {
    if (from.length !== to.length) return Math.sign(to.length - from.length);
    const at = to.findIndex((part, i) => part !== from[i]);
    return at < 0 ? 0 : Math.sign(to[at] - from[at]);
  }

  let last = untrack(() => partsOf(value));
  let way = 1;

  $effect.pre(() => {
    const next = partsOf(value);
    way = direction(last, next) || way;
    last = next;
  });

  function turn(
    _node: HTMLElement,
    { i }: { i: number },
    options: { direction?: 'in' | 'out' | 'both' } = {}
  ): TransitionConfig {
    const level = motionLevel();
    if (level === 'off') return { duration: 0 };
    const leaves = options.direction === 'out';
    if (level === 'reduced')
      return { duration: (leaves ? FADE.out : FADE.in) * tempo(), css: (t) => `opacity: ${t}` };
    const spring = springProgress('pop');
    const from = (leaves ? -0.7 : 0.7) * way;
    return {
      duration: spring.duration,
      delay: Math.min(i, STAGGER.cap) * STAGGER.step * tempo(),
      css: (t) => {
        const at = leaves
          ? 1 - spring.at((1 - t) * spring.duration)
          : spring.at(t * spring.duration);
        return `opacity: ${Math.min(1, Math.max(0, at)).toFixed(3)}; transform: translateY(${((1 - at) * from).toFixed(3)}em)`;
      }
    };
  }
</script>

<span class="roll" class:roll--plain={!rolls}
  ><span class="text" aria-label={label} role={label ? 'img' : undefined}>{value}</span
  >{#if rolls}<span class="slots" aria-hidden="true" data-allow-clip
      >{#each chars as { id, ch, i } (id)}<span
          class="slot"
          data-ch={ch}
          style:grid-column="{-i - 2} / {-i - 1}"
          in:turn={{ i }}
          out:turn={{ i }}
        ></span>{/each}</span
    >{/if}</span
>

<style>
  .roll {
    position: relative;
    display: inline-block;
    font-kerning: none;
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: pre;
  }
  .roll--plain {
    display: inline;
    white-space: inherit;
  }
  .roll:not(.roll--plain) .text {
    color: transparent;
  }
  .slots {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    display: grid;
    grid-template-columns: repeat(16, auto);
    pointer-events: none;
    user-select: none;
  }
  .slot {
    grid-row: 1;
    text-align: center;
  }
  .slot::before {
    content: attr(data-ch);
  }
  @media (forced-colors: active) {
    .slots {
      display: none;
    }
  }
</style>
