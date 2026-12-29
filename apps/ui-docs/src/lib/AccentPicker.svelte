<script lang="ts">
  import { Button, IconButton, Popover, Slider, SwatchPicker } from '@orchardlabs/ui';
  import { Palette, RotateCcw } from 'lucide-svelte';
  import { PRESETS, theme } from './theme.svelte';

  const HUES = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 359]
    .map((at) => `oklch(0.68 0.17 ${at})`)
    .join(', ')})`;
  const SWATCHES = PRESETS.map(({ name, hue }) => ({
    value: name,
    label: name,
    fill: `oklch(0.62 0.19 ${hue})`
  }));
  const hue = $derived(theme.hue ?? PRESETS[0].hue);
</script>

<Popover label="Accent colour" placement="bottom-end">
  {#snippet trigger(attrs, open)}
    <IconButton {...attrs} icon={Palette} label="Accent colour" data-open={open || undefined} />
  {/snippet}
  {#snippet children()}
    <div class="touch-hit grid w-60 gap-6 p-4">
      <SwatchPicker
        label="Accent preset"
        size={28}
        options={SWATCHES}
        value={PRESETS.find((preset) => preset.hue === hue)?.name ?? null}
        onchange={(name) => theme.setHue(PRESETS.find((preset) => preset.name === name)!.hue)}
      />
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
