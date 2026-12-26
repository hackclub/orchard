<script lang="ts">
  import { Button, IconButton, Popover } from '@orchardlabs/ui';
  import { Palette, RotateCcw } from 'lucide-svelte';
  import { PRESETS, theme } from './theme.svelte';

  const hue = $derived(theme.hue ?? PRESETS[0].hue);
</script>

<Popover label="Accent colour" placement="bottom-end">
  {#snippet trigger(attrs, open)}
    <IconButton {...attrs} icon={Palette} label="Accent colour" data-open={open || undefined} />
  {/snippet}
  {#snippet children()}
    <div class="touch-hit grid w-60 gap-4 p-4">
      <div class="flex justify-between">
        {#each PRESETS as preset (preset.name)}
          <button
            type="button"
            class="swatch"
            style:--swatch="oklch(0.62 0.19 {preset.hue})"
            aria-label="Accent preset {preset.name}"
            aria-pressed={hue === preset.hue}
            title={preset.name}
            onclick={() => theme.setHue(preset.hue)}
          ></button>
        {/each}
      </div>
      <input
        type="range"
        min="0"
        max="359"
        step="1"
        value={hue}
        aria-label="Accent hue"
        title="Accent hue"
        class="hue"
        oninput={(e) => theme.setHue(e.currentTarget.valueAsNumber)}
      />
      <Button icon={RotateCcw} disabled={theme.hue === null} onclick={() => theme.reset()}>
        Reset accent
      </Button>
    </div>
  {/snippet}
</Popover>

<style>
  .swatch {
    width: 1.75rem;
    height: 1.75rem;
    border: 3px solid var(--bg-raised);
    border-radius: 999px;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--border-default);
    cursor: pointer;
    transition: box-shadow var(--dur-fast) var(--ease-out);
  }
  .swatch:hover {
    box-shadow: 0 0 0 1px var(--border-strong);
  }
  .swatch[aria-pressed='true'] {
    box-shadow: 0 0 0 2px var(--swatch);
  }
  .hue {
    width: 100%;
    height: 1.5rem;
    margin: 0;
    border-radius: 999px;
    background: none;
    appearance: none;
    cursor: pointer;
  }
  @media (pointer: coarse) {
    .hue {
      height: 2.75rem;
    }
  }
  .hue::-webkit-slider-runnable-track {
    height: 0.5rem;
    border-radius: 999px;
    background: var(--track);
  }
  .hue::-moz-range-track {
    height: 0.5rem;
    border-radius: 999px;
    background: var(--track);
  }
  .hue::-webkit-slider-thumb {
    width: 1.25rem;
    height: 1.25rem;
    margin-top: -0.375rem;
    border: 3px solid white;
    border-radius: 999px;
    background: var(--accent);
    box-shadow: var(--shadow-raised);
    appearance: none;
  }
  .hue::-moz-range-thumb {
    width: 0.875rem;
    height: 0.875rem;
    border: 3px solid white;
    border-radius: 999px;
    background: var(--accent);
    box-shadow: var(--shadow-raised);
  }
  .hue {
    --track: linear-gradient(
      to right,
      oklch(0.68 0.17 0),
      oklch(0.68 0.17 60),
      oklch(0.68 0.17 120),
      oklch(0.68 0.17 180),
      oklch(0.68 0.17 240),
      oklch(0.68 0.17 300),
      oklch(0.68 0.17 359)
    );
  }
</style>
