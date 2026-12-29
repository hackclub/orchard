<script lang="ts">
  import { Pipette } from 'lucide-svelte';
  import { onMount, untrack } from 'svelte';
  import { contrastRatio } from '../../tokens/color';
  import Badge from '../content/Badge.svelte';
  import IconButton from '../forms/IconButton.svelte';
  import Input from '../forms/Input.svelte';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import ColorArea from './ColorArea.svelte';
  import ColorChannel from './ColorChannel.svelte';
  import {
    channelsOf,
    flatten,
    formatColor,
    normalizeHex,
    parseColor,
    resolveColor,
    withChannel,
    type Held,
    type Hsva
  } from './color-space';
  import { loadRecent, recentColors } from './recent-colors.svelte';
  import Slider from './Slider.svelte';
  import SwatchPicker from './SwatchPicker.svelte';
  import { onThemeChange } from './theme-watch';
  import type { ColorFormat, ColorPickerProps } from './types';

  type EyeDropper = new () => { open: () => Promise<{ sRGBHex: string }> };

  let {
    value,
    label,
    format = $bindable('rgb'),
    alpha = false,
    against,
    againstRole = 'background',
    contrastTarget = 4.5,
    swatches = [],
    recentKey = null,
    disabled = false,
    shown = true,
    onpick
  }: Omit<ColorPickerProps, 'value' | 'onchange'> & {
    shown?: boolean;
    value: string;
    onpick: (value: string) => void;
  } = $props();

  const FORMATS = [
    { value: 'rgb', label: 'RGB' },
    { value: 'hsl', label: 'HSL' },
    { value: 'oklch', label: 'OKLCH' }
  ];

  let root = $state<HTMLElement>();
  let color = $state.raw<Hsva>(untrack(() => parseColor(value)));
  let held = $state.raw<Held | null>(null);
  let draft = $state<string | null>(null);
  let dropper = $state.raw<EyeDropper>();
  let looked = $state(false);
  let palette = $state.raw<{ value: string; label: string; fill: string }[]>(
    untrack(() =>
      swatches.map(({ value: css, label: name }) => ({ value: css, label: name, fill: css }))
    )
  );
  let ready = $state(false);
  let ground = $state<string | null>(null);
  let page = $state('#ffffff');
  let resolved = false;
  let stale = true;

  const hex = $derived(formatColor(color, alpha));
  const solid = $derived(formatColor(color));
  const channels = $derived(channelsOf(color, format, held));
  const recents = $derived(recentColors(recentKey).filter((one) => alpha || one.length === 7));
  const seen = $derived(
    alpha && ground ? flatten(color, againstRole === 'text' ? page : ground) : solid
  );
  const ratio = $derived(ground ? contrastRatio(seen, ground) : null);
  const passes = $derived(ratio !== null && ratio >= contrastTarget);
  const invalid = $derived(draft !== null && normalizeHex(draft, alpha) === null);

  $effect.pre(() => {
    const next = normalizeHex(value, true);
    untrack(() => {
      if (!next || next === formatColor(color, true)) return;
      color = parseColor(next, color);
      held = null;
    });
  });

  function resolveTokens(near: Element) {
    const taken = new Set<string>();
    palette = swatches.flatMap(({ value: css, label: name }) => {
      const found = resolveColor(css, near);
      if (!found || taken.has(found)) return [];
      taken.add(found);
      return [{ value: found, label: name, fill: found }];
    });
    ground = against ? resolveColor(against, near) : null;
    page = resolveColor('var(--bg-app)', near) ?? '#ffffff';
    ready = true;
  }

  $effect(() => {
    void [swatches, against];
    stale = true;
  });

  $effect(() => {
    const near = root;
    const visible = shown;
    void [swatches, against];
    if (!near) return;
    if (stale && (visible || !resolved)) {
      untrack(() => resolveTokens(near));
      resolved = true;
      stale = false;
    }
    return onThemeChange(near, () => {
      if (visible) resolveTokens(near);
      else stale = true;
    });
  });

  onMount(() => {
    if (recentKey) loadRecent(recentKey);
    dropper = (window as { EyeDropper?: EyeDropper }).EyeDropper;
    looked = true;
  });

  function pick(next: Hsva, typed: Held | null = null) {
    if (disabled) return;
    held = typed;
    const before = hex;
    color = next;
    const after = formatColor(next, alpha);
    if (after !== before) onpick(after);
  }

  function pickHex(next: string) {
    const parsed = parseColor(next, color);
    pick(next.length === 7 ? { ...parsed, a: 1 } : parsed);
  }

  function typeHex(event: Event & { currentTarget: HTMLInputElement }) {
    draft = event.currentTarget.value;
    const next = normalizeHex(draft, alpha);
    if (next && draft.replace('#', '').trim().length >= 6) pickHex(next);
  }

  function settleHex() {
    const next = draft === null ? null : normalizeHex(draft, alpha);
    draft = null;
    if (next) pickHex(next);
  }

  async function drop() {
    if (!dropper) return;
    let found: string;
    try {
      found = (await new dropper().open()).sRGBHex;
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      throw reason;
    }
    const next = normalizeHex(found);
    if (next) pickHex(next);
  }
</script>

<div class="panel" bind:this={root} style:--picked={hex}>
  <ColorArea
    hue={color.h}
    saturation={color.s}
    brightness={color.v}
    color={solid}
    label="{label} saturation and brightness"
    {disabled}
    onpick={(s, v) => pick({ ...color, s, v })}
  />

  <div class="mix">
    {#if dropper || !looked}
      <span class="dropper" class:dropper--waiting={!dropper}>
        <IconButton
          icon={Pipette}
          variant="secondary"
          label="Pick a color from the screen"
          {disabled}
          onclick={drop}
        />
      </span>
    {/if}
    <span class="now" aria-hidden="true"></span>
    <div class="sliders">
      <Slider
        label="{label} hue"
        value={Math.round(color.h)}
        max={360}
        track="linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)"
        thumb="hsl({color.h} 100% 50%)"
        valueText="{Math.round(color.h)}°"
        {disabled}
        onchange={(h) => pick({ ...color, h })}
      />
      {#if alpha}
        <Slider
          label="{label} opacity"
          value={Math.round(color.a * 100)}
          max={100}
          track="linear-gradient(to right, transparent, {solid}), var(--checker)"
          thumb="linear-gradient({hex}, {hex}), var(--checker)"
          valueText="{Math.round(color.a * 100)}%"
          {disabled}
          onchange={(a) => pick({ ...color, a: a / 100 })}
        />
      {/if}
    </div>
  </div>

  <div class="spaces">
    <SegmentedControl
      size="sm"
      grow
      label="{label} format"
      options={FORMATS}
      value={format}
      {disabled}
      onchange={(next) => (format = next as ColorFormat)}
    />
    <div class="fields" class:fields--alpha={alpha}>
      <div class="hex">
        <Input
          size="sm"
          spellcheck="false"
          autocomplete="off"
          label="{label} hex"
          value={draft ?? hex}
          error={invalid}
          {disabled}
          oninput={typeHex}
          onblur={settleHex}
          onkeydown={(event: KeyboardEvent) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            settleHex();
          }}
        />
        <span class="caption" aria-hidden="true">Hex</span>
      </div>
      {#each channels as channel (`${format}-${channel.id}`)}
        <ColorChannel
          {channel}
          {disabled}
          onpick={(value) => {
            const next = withChannel(color, format, channel.id, value, held);
            pick(next.color, next.held);
          }}
        />
      {/each}
    </div>
  </div>

  {#if palette.length}
    <SwatchPicker
      label="{label} swatches"
      size={24}
      options={palette}
      value={hex}
      {disabled}
      onchange={pickHex}
    />
  {/if}

  {#if recents.length}
    <div class="recent">
      <span class="caption">Recent</span>
      <SwatchPicker
        label="{label} recent colors"
        size={24}
        options={recents.map((one) => ({ value: one, label: one, fill: one }))}
        value={hex}
        {disabled}
        onchange={pickHex}
      />
    </div>
  {/if}

  {#if against && !ready}
    <div class="contrast" aria-hidden="true"><span class="sample sample--waiting"></span></div>
  {:else if ratio !== null && ground}
    <div class="contrast" data-contrast={passes ? 'pass' : 'fail'}>
      <span
        class="sample"
        data-audit-sample
        aria-hidden="true"
        style:color={againstRole === 'text' ? ground : seen}
        style:background={againstRole === 'text' ? seen : ground}>Aa</span
      >
      <span class="ratio"
        ><span class="sr-only">Contrast </span>{(Math.floor(ratio * 100) / 100).toFixed(2)}:1</span
      >
      <Badge tone={passes ? 'success' : 'error'}>
        {passes ? (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : 'Enough') : 'Too low'}
      </Badge>
    </div>
  {/if}
</div>

<style>
  .panel {
    --checker: repeating-conic-gradient(#b5b5b5 0 25%, #fff 0 50%) 0 0 / 0.5rem 0.5rem;
    display: grid;
    gap: var(--space-4);
    width: 100%;
    min-width: 0;
  }
  .mix {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
  }
  .now {
    flex-shrink: 0;
    width: var(--control-md);
    height: var(--control-md);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: linear-gradient(var(--picked), var(--picked)), var(--checker);
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--neutral-10) 14%, transparent);
  }
  .dropper {
    display: flex;
    flex-shrink: 0;
  }
  .dropper--waiting {
    visibility: hidden;
  }
  .sliders {
    display: grid;
    flex: 1;
    gap: var(--gap-related);
    min-width: 0;
  }
  .spaces {
    display: grid;
    gap: var(--gap-related);
  }
  .fields {
    display: grid;
    grid-template-columns: 5.25rem repeat(3, minmax(0, 1fr));
    gap: var(--space-1);
  }
  .fields--alpha {
    grid-template-columns: 6.5rem repeat(3, minmax(0, 1fr));
  }
  .hex {
    display: grid;
    gap: var(--gap-hint);
    min-width: 0;
    text-align: center;
  }
  .hex :global(input) {
    font-feature-settings: var(--font-features-ident);
    text-align: center;
  }
  .caption {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .recent {
    display: grid;
    gap: var(--gap-label);
  }
  .contrast {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .sample {
    display: grid;
    place-items: center;
    width: var(--control-lg);
    height: var(--control-sm);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--neutral-10) 14%, transparent);
    font-weight: var(--weight-medium);
  }
  .sample--waiting {
    visibility: hidden;
  }
  .ratio {
    flex: 1;
    color: var(--text-default);
    font-variant-numeric: tabular-nums;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
