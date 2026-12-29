<script lang="ts">
  import { Button, IconButton, Popover, Slider, tip } from '@orchardlabs/ui';
  import { Palette, RotateCcw } from 'lucide-svelte';
  import { PRESETS, theme } from './theme.svelte';

  const HUES = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 359]
    .map((at) => `oklch(0.68 0.17 ${at})`)
    .join(', ')})`;
  const hue = $derived(theme.hue ?? PRESETS[0].hue);
</script>

<Popover label="Accent colour" placement="bottom-end">
  {#snippet trigger(attrs, open)}
    <IconButton {...attrs} icon={Palette} label="Accent colour" data-open={open || undefined} />
  {/snippet}
  {#snippet children()}
    <div class="touch-hit grid w-60 gap-6 p-4">
      <div class="flex justify-between">
        {#each PRESETS as preset (preset.name)}
          <button
            type="button"
            class="swatch"
            style:--swatch="oklch(0.62 0.19 {preset.hue})"
            aria-label="Accent preset {preset.name}"
            aria-pressed={hue === preset.hue}
            {@attach tip(() => preset.name)}
            onclick={() => theme.setHue(preset.hue)}
          ></button>
        {/each}
      </div>
      <Slider
        label="Accent hue"
        max={359}
        value={hue}
        track={HUES}
        thumb="oklch(0.68 0.17 {hue})"
        valueText="{hue}°"
        onchange={(next) => theme.setHue(next)}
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
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--border-default);
    cursor: pointer;
    transition: box-shadow var(--dur-fast) var(--ease-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .swatch:hover {
      box-shadow: 0 0 0 1px var(--border-strong);
    }
  }
  .swatch[aria-pressed='true'] {
    box-shadow: 0 0 0 2px var(--swatch);
  }
</style>
