<script lang="ts">
  import { morphing, resize } from '../../motion/index';

  let { value, label = undefined }: { value: string; label?: string } = $props();

  const ROLLS = /^[\d\s.,:%+\-−/$€£a-z]{1,16}$/i;
  const rolls = $derived(ROLLS.test(value) && /\d/.test(value));
  const chars = $derived(
    rolls ? [...value].reverse().map((ch, i) => ({ id: `${i}${ch}`, ch, i })) : []
  );
</script>

<span class="roll" class:roll--plain={!rolls} {@attach resize({ axis: 'width', change: 'content' })}
  ><span class="text" aria-label={label} role={label ? 'img' : undefined}>{value}</span
  >{#if rolls}<span class="slots" aria-hidden="true" data-allow-clip
      >{#each chars as { id, ch, i } (id)}<span
          class="slot"
          data-ch={ch}
          style:grid-column="{-i - 2} / {-i - 1}"
          in:morphing
          out:morphing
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
