<script lang="ts">
  import { RotateCcw } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import { drive, motionLevel } from '../../motion/index';
  import Button from '../forms/Button.svelte';
  import { appear } from './motion.svelte';
  import type { AmountSliderProps } from './types';

  let {
    label,
    value = $bindable(null),
    stops,
    marks = undefined,
    fitMarks = false,
    format,
    parse,
    fallback = null,
    fallbackLabel = 'Default',
    limit = null,
    limitLabel = 'Your limit',
    exhaustedText = 'Nothing left',
    usage = null,
    recommended = null,
    disabled = false,
    onchange = undefined
  }: AmountSliderProps = $props();

  const uid = $props.id();

  let dragging = $state(false);
  let editing = $state(false);
  let room = $state(0);
  let draft = $state('');

  const shown = $derived(value ?? fallback);
  const isDefault = $derived(value == null);
  const display = $derived(
    shown == null
      ? fallbackLabel
      : isDefault
        ? `${fallbackLabel} · ${format(shown)}`
        : format(shown)
  );
  const exhausted = $derived(limit != null && limit <= 0);
  const ceiling = $derived(limit != null && limit > 0 ? limit : null);
  const over = $derived(shown != null && ceiling != null && shown > ceiling);
  const notes = $derived.by(() => {
    if (exhausted) return [{ text: exhaustedText, wrong: true }];
    if (over && ceiling != null) {
      const text = isDefault
        ? `${fallbackLabel} is more than the ${format(ceiling)} you have left`
        : `Over ${limitLabel.toLowerCase()} of ${format(ceiling)}`;
      return [{ text, wrong: true }];
    }
    if (usage != null) return [{ text: `Using ${format(usage)} right now`, wrong: false }];
    if (ceiling != null) return [{ text: `${format(ceiling)} available`, wrong: false }];
    return [];
  });
  const near = (a: number, b: number) => Math.abs(Math.log(a) - Math.log(b)) < Math.log(1.25);

  const scale = $derived.by(() => {
    const base = [...stops].sort((x, y) => x - y);
    if (ceiling == null) return base;
    const list = base.filter((n) => n < ceiling && !near(n, ceiling));
    let top = base[base.length - 1];
    while (top * 2 < ceiling) {
      top *= 2;
      if (!near(top, ceiling)) list.push(top);
    }
    list.push(ceiling);
    if (shown != null && shown > ceiling) list.push(shown);
    return list.length > 1 ? list : [ceiling / 2, ceiling];
  });
  const usable = $derived(ceiling == null ? scale : scale.filter((n) => n <= ceiling));
  const lo = $derived(Math.log(scale[0]));
  const hi = $derived(Math.log(scale[scale.length - 1]));

  const autoMarks = $derived.by(() => {
    const ends = usable.length ? usable : scale;
    const first = ends[0];
    const last = ends[ends.length - 1];
    const count = 5;
    const picked: number[] = [first];
    for (let k = 1; k < count - 1; k++) {
      const target = Math.exp(
        Math.log(first) + ((Math.log(last) - Math.log(first)) * k) / (count - 1)
      );
      const candidate = ends[nearestIndex(target, ends)];
      const gap = (Math.log(candidate) - Math.log(picked[picked.length - 1])) / (hi - lo || 1);
      const tail = (Math.log(last) - Math.log(candidate)) / (hi - lo || 1);
      if (gap > 0.14 && tail > 0.14) picked.push(candidate);
    }
    if (last !== first) picked.push(last);
    return picked;
  });
  const shownMarks = $derived(marks ?? autoMarks);
  const MARK_GAP = 8;
  let markRow = $state<HTMLElement>();
  let crowded = $state<number[]>([]);

  $effect(() => {
    if (!fitMarks || !markRow) {
      crowded = [];
      return;
    }
    const amounts = shownMarks;
    const labels = [...markRow.children];
    const measure = () => {
      const boxes = labels.map((label) => label.getBoundingClientRect());
      const last = boxes.length - 1;
      let edge = -Infinity;
      crowded = amounts.filter((_, i) => {
        const box = boxes[i];
        const fits =
          i === last ||
          (box.left >= edge + MARK_GAP && (i === 0 || box.right + MARK_GAP <= boxes[last].left));
        if (fits) edge = box.right;
        return !fits;
      });
    };
    const watcher = new ResizeObserver(measure);
    for (const el of [markRow, ...labels]) watcher.observe(el);
    return () => watcher.disconnect();
  });

  function pos(n: number) {
    if (hi === lo) return 1;
    return Math.min(1, Math.max(0, (Math.log(n) - lo) / (hi - lo)));
  }

  function nearestIndex(n: number, list: number[]) {
    let best = 0;
    for (let i = 1; i < list.length; i++) {
      if (Math.abs(Math.log(list[i]) - Math.log(n)) < Math.abs(Math.log(list[best]) - Math.log(n)))
        best = i;
    }
    return best;
  }

  function commit(next: number | null) {
    if (next === value) return;
    value = next;
    onchange?.(next);
  }

  function reset() {
    (exhausted ? root : range)?.focus({ preventScroll: true });
    commit(null);
  }

  function fromTrack(p: number) {
    const n = Math.exp(lo + p * (hi - lo));
    const list = usable.length ? usable : scale;
    commit(list[nearestIndex(n, list)]);
  }

  function step(dir: 1 | -1) {
    const list = usable.length ? usable : scale;
    const at = nearestIndex(shown ?? list[0], list);
    const current = list[at];
    let i = at;
    if (shown != null && dir > 0 && current < shown) i = at;
    else if (shown != null && dir < 0 && current > shown) i = at;
    else i = at + dir;
    commit(list[Math.min(list.length - 1, Math.max(0, i))]);
  }

  const place = $derived(shown != null ? pos(shown) : 0);
  const start = untrack(() => place);
  let root = $state<HTMLElement>();
  let track = $state<HTMLElement>();
  let range = $state<HTMLInputElement>();
  let caught = false;
  let fresh = false;
  const thumb = drive(
    { at: start },
    ({ at }) => track?.style.setProperty('--at', at.toFixed(5)),
    0.0005
  );

  $effect(() => {
    const at = place;
    if (!dragging) settle(at);
  });
  $effect(() => () => thumb.stop());

  function settle(at: number) {
    if (motionLevel() === 'full') return thumb.to({ at }, 'glide');
    thumb.stop();
    thumb.jump({ at });
  }

  function hold(at: number) {
    const far = Math.abs(at - thumb.values.at) * (track?.offsetWidth ?? 0) > 1.5;
    const chase = motionLevel() === 'full' && far && !caught && (fresh || thumb.moving());
    fresh = false;
    if (chase) return thumb.to({ at }, 'track');
    caught = true;
    thumb.stop();
    thumb.jump({ at });
  }

  function slide(at: number) {
    if (dragging) hold(at);
    fromTrack(at);
  }

  function grab() {
    caught = false;
    fresh = true;
    dragging = true;
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') step(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') step(-1);
    else if (e.key === 'Home') commit((usable.length ? usable : scale)[0]);
    else if (e.key === 'End') commit((usable.length ? usable : scale).at(-1)!);
    else return;
    e.preventDefault();
  }

  function startEdit() {
    draft = shown != null ? format(shown) : '';
    editing = true;
  }

  function finishEdit(el: HTMLInputElement) {
    if (!editing) return;
    editing = false;
    const untouched = shown != null && draft === format(shown);
    const parsed = untouched ? null : parse(draft.trim());
    if (parsed != null && parsed > 0) commit(parsed);
    el.value = display;
  }
</script>

<div
  class="amount"
  class:amount--off={disabled || exhausted}
  data-disabled={disabled || exhausted || undefined}
  role="group"
  aria-label={label}
  tabindex="-1"
  bind:this={root}
>
  <div class="head">
    <label class="label" for="{uid}-value">{label}</label>
    <div class="readout">
      {#if fallback != null}
        <span class="slot">
          {#if !isDefault}<span class="reset" transition:appear>
              <Button
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                label="Use {fallbackLabel.toLowerCase()}"
                {disabled}
                onclick={reset}
              /></span
            >{/if}
        </span>
      {/if}
      <input
        id="{uid}-value"
        class="value"
        class:value--default={isDefault}
        class:value--over={over}
        style:min-width={editing ? `${room}px` : undefined}
        value={editing ? draft : display}
        disabled={disabled || exhausted}
        aria-invalid={over || undefined}
        spellcheck="false"
        autocomplete="off"
        aria-describedby="{uid}-note"
        onfocus={(e) => {
          const input = e.currentTarget as HTMLInputElement;
          room = input.offsetWidth;
          startEdit();
          requestAnimationFrame(() => {
            if (document.activeElement === input) input.select();
          });
        }}
        oninput={(e) => (draft = (e.currentTarget as HTMLInputElement).value)}
        onblur={(e) => finishEdit(e.currentTarget as HTMLInputElement)}
        onkeydown={(e) => {
          if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            editing = false;
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
      />
    </div>
  </div>

  <div
    class="track"
    class:track--dragging={dragging}
    bind:this={track}
    style:--at={start}
    style:--limit={ceiling != null ? pos(ceiling) : 1}
    style:--used={usage != null ? pos(usage) : 0}
    style:--suggested={recommended != null ? pos(recommended) : 0}
  >
    <div class="rail">
      {#if ceiling != null && pos(ceiling) < 1}<span class="beyond"></span>{/if}
      {#if usage != null}<span class="used"></span>{/if}
      {#if recommended != null}<span class="suggested"></span>{/if}
      {#if shown != null}<span class="fill" class:fill--default={isDefault}></span>{/if}
    </div>
    {#if shown != null}
      <span class="thumb" class:thumb--default={isDefault} class:thumb--over={over}></span>
    {/if}
    <input
      type="range"
      class="range"
      bind:this={range}
      min="0"
      max="1000"
      step="1"
      value={shown != null ? Math.round(pos(shown) * 1000) : 0}
      aria-label={label}
      aria-valuetext={display}
      disabled={disabled || exhausted}
      oninput={(e) => slide(Number((e.currentTarget as HTMLInputElement).value) / 1000)}
      onpointerdown={grab}
      onpointerup={() => (dragging = false)}
      onpointercancel={() => (dragging = false)}
      {onkeydown}
    />
  </div>

  <div class="marks" aria-hidden="true" bind:this={markRow}>
    {#each shownMarks as mark (mark)}
      <span
        class="mark"
        class:mark--crowded={crowded.includes(mark)}
        class:mark--beyond={ceiling != null && mark > ceiling}
        style:--p={pos(mark)}>{format(mark)}</span
      >
    {/each}
  </div>

  <p class="note" id="{uid}-note">
    {#each notes as { text, wrong } (text)}
      <span class="words" class:words--over={wrong} transition:appear>{text}</span>
    {/each}
  </p>
</div>

<style>
  .amount {
    display: flex;
    flex-direction: column;
    gap: var(--gap-related);
    min-width: 0;
  }
  .amount:focus {
    outline: none;
  }
  .amount:focus-visible {
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .amount--off :is(.label, .value, .mark, .words) {
    color: var(--text-faint);
  }
  .amount--off .fill,
  .amount--off .used {
    background: var(--neutral-6);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-row);
    min-height: 2rem;
  }
  .label {
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
  }
  .readout {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .slot,
  .reset {
    display: inline-flex;
  }
  .slot {
    min-width: var(--control-sm);
  }
  .value {
    field-sizing: content;
    min-width: 3.5rem;
    height: 2rem;
    padding: 0 var(--control-pad);
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--fill-quiet);
    color: var(--text-default);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    font-size: var(--text-headline);
    font-weight: var(--weight-semibold);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-align: right;
    transition: background-color var(--fade-in) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .value:hover:not(:disabled) {
      background: var(--bg-hover);
    }
  }
  .value:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
    background: var(--bg-raised);
  }
  .value--default {
    font-weight: var(--weight-medium);
    color: var(--text-muted);
  }
  .value--over {
    box-shadow: inset 0 0 0 1px var(--status-error);
    color: var(--status-error);
  }
  .track {
    position: relative;
    height: 1.5rem;
    margin: 0 0.5625rem;
  }
  .rail {
    position: absolute;
    inset: 50% 0 auto;
    height: 0.375rem;
    border-radius: var(--radius-pill);
    background: var(--fill-quiet);
    box-shadow: inset 0 0 0 0.5px var(--rule);
    overflow: hidden;
    transform: translateY(-50%);
  }
  .beyond {
    position: absolute;
    inset: 0 0 0 calc(var(--limit) * 100%);
    background: repeating-linear-gradient(
      -45deg,
      color-mix(in oklab, var(--neutral-10) 10%, transparent) 0 2px,
      transparent 2px 5px
    );
  }
  .used {
    position: absolute;
    inset: 0 auto 0 0;
    width: calc(var(--used) * 100%);
    background: color-mix(in oklab, var(--accent-solid) 30%, transparent);
  }
  .suggested {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(var(--suggested) * 100% - 1px);
    width: 2px;
    background: var(--status-success-solid);
    z-index: 1;
  }
  .fill {
    position: absolute;
    inset: 0;
    background: var(--accent-solid);
    transform: translateX(calc((var(--at) - 1) * 100%));
  }
  .fill--default {
    background: color-mix(in oklab, var(--neutral-10) 22%, transparent);
  }
  .thumb {
    position: absolute;
    top: 50%;
    left: calc(var(--at) * 100%);
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 50%;
    background: var(--bg-raised);
    box-shadow:
      0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 18%, transparent),
      0 1px 3px color-mix(in oklab, var(--neutral-10) 22%, transparent);
    transform: translate(-50%, -50%);
    transition: scale calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift);
    pointer-events: none;
  }
  .thumb--default {
    box-shadow:
      inset 0 0 0 1.5px color-mix(in oklab, var(--neutral-10) 30%, transparent),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 14%, transparent);
  }
  .thumb--over {
    box-shadow:
      inset 0 0 0 2px var(--status-error),
      0 1px 3px color-mix(in oklab, var(--neutral-10) 22%, transparent);
  }
  .track--dragging .thumb {
    scale: calc(1 + 0.12 * var(--motion-move));
  }
  .range {
    position: absolute;
    inset: 0 -0.5625rem;
    width: calc(100% + 1.125rem);
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .range:disabled {
    cursor: not-allowed;
  }
  .track:has(.range:focus-visible) .thumb {
    box-shadow:
      0 0 0 var(--focus-ring-width) var(--focus-ring-color),
      0 1px 3px color-mix(in oklab, var(--neutral-10) 22%, transparent);
  }
  .marks {
    position: relative;
    height: 1rem;
    margin: 0 0.5625rem;
  }
  .mark {
    position: absolute;
    left: calc(var(--p) * 100%);
    font-size: var(--text-caption);
    line-height: 1rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
    transform: translateX(-50%);
  }
  .mark:first-child {
    transform: translateX(-0.5625rem);
  }
  .mark:last-child {
    transform: translateX(calc(-100% + 0.5625rem));
  }
  .mark--crowded {
    visibility: hidden;
  }
  .mark--beyond {
    color: var(--text-muted);
  }
  .note {
    display: grid;
    min-height: 1.125rem;
    margin: 0;
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-muted);
  }
  .words {
    grid-area: 1 / 1;
  }
  .words--over {
    color: var(--status-error);
  }
  @media (pointer: coarse) {
    .value {
      font-size: 1rem;
    }
    .range {
      top: -0.625rem;
      height: calc(100% + 1.25rem);
    }
  }
</style>
