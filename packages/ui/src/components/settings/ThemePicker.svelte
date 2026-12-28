<script lang="ts">
  import { Moon, Sun, SunMoon } from 'lucide-svelte';
  import { fieldFalloff, fieldWheel, nodeSwatch, specChip } from '../../tokens/generate';
  import {
    DEFAULT_PRESET_ID,
    MAX_NODES,
    MIN_NODES,
    PALETTE_PRESETS,
    matchPresetId,
    moveConstellation,
    presetById,
    setNodeCount,
    specNodes,
    type Scheme,
    type ThemeSpec
  } from '../../tokens/spec';
  import SegmentedControl from '../forms/SegmentedControl.svelte';
  import SettingRow from './SettingRow.svelte';
  import SettingsList from './SettingsList.svelte';
  import Slider from './Slider.svelte';
  import Stepper from './Stepper.svelte';
  import SwatchPicker from './SwatchPicker.svelte';
  import type { ThemePickerProps } from './types';

  let {
    mode = $bindable('auto'),
    presetId = $bindable(DEFAULT_PRESET_ID),
    spec = $bindable(PALETTE_PRESETS[0].spec),
    scheme = undefined,
    onmode = undefined,
    onpreset = undefined,
    onpreview = undefined,
    onspec = undefined,
    children = undefined
  }: ThemePickerProps = $props();

  const MODES = [
    { value: 'auto', label: 'Auto', hint: 'Follows your system appearance', icon: SunMoon },
    { value: 'light', label: 'Light', hint: 'Always light', icon: Sun },
    { value: 'dark', label: 'Dark', hint: 'Always dark', icon: Moon }
  ];

  let frame = $state<HTMLDivElement>();
  let inherited = $state<Scheme>('light');
  let wheelEl = $state<HTMLDivElement>();
  let dragging = $state(false);

  const shown = $derived(scheme ?? inherited);
  const wheel = $derived(fieldWheel(shown));
  const falloff = $derived(fieldFalloff(shown));
  const nodes = $derived(specNodes(spec).map((node) => ({ node, color: nodeSwatch(node, shown) })));
  const modeHint = $derived(MODES.find((item) => item.value === mode)?.hint);
  const paletteName = $derived(presetById(presetId)?.name ?? 'Custom');
  const paletteOptions = $derived(
    PALETTE_PRESETS.map((item) => ({
      value: item.id,
      label: item.name,
      fill: specChip(item.spec, shown)
    }))
  );

  $effect(() => {
    const host = frame;
    if (scheme || !host) return;
    const read = () =>
      (inherited = getComputedStyle(host).colorScheme.includes('dark') ? 'dark' : 'light');
    read();
    const watch = new MutationObserver(read);
    watch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-scheme']
    });
    return () => watch.disconnect();
  });

  function setMode(next: string) {
    mode = next as typeof mode;
    onmode?.(mode);
  }

  function setPreset(id: string) {
    presetId = id;
    spec = presetById(id)?.spec ?? spec;
    onpreset?.(id);
  }

  function preview(next: ThemeSpec) {
    spec = next;
    presetId = matchPresetId(next);
    onpreview?.(next);
  }

  function commit(next: ThemeSpec) {
    spec = next;
    presetId = matchPresetId(next);
    onspec?.(next);
  }

  function startDrag(event: PointerEvent) {
    if (!wheelEl || event.button !== 0) return;
    const rect = wheelEl.getBoundingClientRect();
    const origin = { x: event.clientX, y: event.clientY };
    const base = spec;
    let latest = base;
    dragging = true;

    const move = (moved: PointerEvent) => {
      latest = moveConstellation(
        base,
        (moved.clientX - origin.x) / rect.width,
        (moved.clientY - origin.y) / rect.height
      );
      preview(latest);
    };
    const end = () => {
      dragging = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      commit(latest);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  function nudge(event: KeyboardEvent) {
    const step = event.shiftKey ? 0.05 : 0.012;
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step]
    };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    commit(moveConstellation(spec, delta[0], delta[1]));
  }

  function setCount(count: number) {
    if (count !== spec.count) commit(setNodeCount(spec, count));
  }
</script>

<div class="frame" bind:this={frame}>
  <div class="picker">
    <div class="stage">
      <div
        bind:this={wheelEl}
        class="wheel"
        class:wheel--dragging={dragging}
        style="--field-wheel: {wheel}; --field-falloff: {falloff};"
      >
        <button
          type="button"
          class="grab"
          aria-label="Color wheel. Drag to move every color together, or use the arrow keys."
          onpointerdown={startDrag}
          onkeydown={nudge}
        ></button>
        {#each nodes as entry, index (index)}
          <span
            class="node"
            class:node--lead={index === 0}
            style="--x: {entry.node.x}; --y: {entry.node.y}; --node-color: {entry.color};"
          ></span>
        {/each}
      </div>
    </div>

    <SettingsList label="Theme">
      <SettingRow label="Appearance" hint={modeHint}>
        <SegmentedControl options={MODES} value={mode} label="Appearance" onchange={setMode} />
      </SettingRow>
      <SettingRow label="Palette" hint={paletteName}>
        <SwatchPicker
          options={paletteOptions}
          value={presetId}
          label="Palette"
          onchange={setPreset}
        />
      </SettingRow>
      {@render children?.()}
      <SettingRow label="Colors" hint="Points on the wheel">
        <Stepper
          label="Colors"
          size="sm"
          shape="capsule"
          min={MIN_NODES}
          max={MAX_NODES}
          value={spec.count}
          onchange={setCount}
        />
      </SettingRow>
      <SettingRow wide label="Blend" hint="How much the colors tint surfaces">
        <div class="dial">
          <Slider
            label="Blend"
            min={0}
            max={1}
            step={0.01}
            value={spec.blend}
            onchange={(blend) => commit({ ...spec, blend })}
          />
        </div>
      </SettingRow>
      <SettingRow wide label="Grain" hint="Noise texture over the background">
        <div class="dial">
          <Slider
            label="Grain"
            min={0}
            max={1}
            step={0.01}
            value={spec.grain}
            onchange={(grain) => commit({ ...spec, grain })}
          />
        </div>
      </SettingRow>
    </SettingsList>
  </div>
</div>

<style>
  .frame {
    container-type: inline-size;
  }

  .picker {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-group);
  }

  @container (min-width: 44rem) {
    .picker {
      grid-template-columns: 15rem minmax(0, 1fr);
      align-items: center;
    }
  }

  .stage {
    display: flex;
    justify-content: center;
  }

  .wheel {
    position: relative;
    container-type: inline-size;
    width: min(15rem, 100%);
    aspect-ratio: 1;
    border-radius: 50%;
    cursor: grab;
    touch-action: none;
    background-image: var(--field-falloff), var(--field-wheel);
    box-shadow:
      inset 0 0 0 1px var(--border-default),
      var(--shadow-raised);
    transition: box-shadow var(--spring-lift-duration) var(--spring-lift);
  }

  .wheel--dragging {
    cursor: grabbing;
  }

  .grab {
    position: absolute;
    inset: 0;
    width: 100%;
    border: none;
    border-radius: 50%;
    background: none;
    cursor: inherit;
  }

  .grab:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .wheel:has(.grab:focus-visible) {
    box-shadow: var(--shadow-lifted);
  }

  .node {
    position: absolute;
    top: 0;
    left: 0;
    translate: calc(var(--x) * 100cqw) calc(var(--y) * 100cqw);
    width: 1.75rem;
    height: 1.75rem;
    margin: -0.875rem 0 0 -0.875rem;
    border-radius: 50%;
    background: var(--node-color);
    box-shadow:
      0 0 0 3px var(--bg-raised),
      var(--shadow-lifted);
    transition:
      translate calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      scale calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift),
      background-color var(--fade-color) var(--curve-out);
    pointer-events: none;
  }

  .node--lead {
    width: 2.5rem;
    height: 2.5rem;
    margin: -1.25rem 0 0 -1.25rem;
    box-shadow:
      0 0 0 4px var(--bg-raised),
      var(--shadow-lifted);
  }

  .wheel--dragging .node {
    scale: calc(1 + 0.08 * var(--motion-move));
    transition:
      scale calc(var(--spring-lift-duration) * var(--motion-move)) var(--spring-lift),
      background-color 0s;
  }

  .dial {
    width: min(12rem, 100%);
  }
</style>
