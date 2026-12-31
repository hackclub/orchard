<script lang="ts">
  import { Badge } from '@orchardlabs/ui';
  import { composePalette, nodeSwatch } from '@orchardlabs/ui/tokens/generate';
  import {
    DEFAULT_PRESET_ID,
    PALETTE_PRESETS,
    specNodes,
    type ThemeSpec
  } from '@orchardlabs/ui/tokens/spec';
  import { LEGACY_THEMES } from '../../../../../frontend/src/lib/theme/legacy';
  import Block from '$lib/Block.svelte';
  import Page from '$lib/Page.svelte';
  import { theme } from '$lib/theme.svelte';
  import Sample from './Sample.svelte';

  const share = (value: number) => `${Math.round(value * 100)}%`;
  const facts = (spec: ThemeSpec) =>
    [`Blend ${share(spec.blend)}`, spec.grain ? `Grain ${share(spec.grain)}` : null]
      .filter(Boolean)
      .join(', ');
</script>

<svelte:head><title>Themes - Orchard Design System</title></svelte:head>

<Page title="Themes">
  {#each PALETTE_PRESETS as preset (preset.id)}
    <Block title={preset.name} id={preset.id}>
      {#snippet actions()}
        <span class="facts text-callout text-muted">
          {#if preset.id === DEFAULT_PRESET_ID}<Badge>Default</Badge>{/if}
          <span class="dots" aria-hidden="true">
            {#each specNodes(preset.spec) as node, i (i)}
              <span style:background={nodeSwatch(node, theme.dark ? 'dark' : 'light')}></span>
            {/each}
          </span>
          {facts(preset.spec)}
        </span>
      {/snippet}
      <div class="pair">
        <Sample name={preset.name} spec={preset.spec} scheme="light" />
        <Sample name={preset.name} spec={preset.spec} scheme="dark" />
      </div>
    </Block>
  {/each}

  <Block title="Classic" id="classic">
    <div class="pair">
      {#each LEGACY_THEMES as old (old.id)}
        <div class="old">
          <h3 class="text-headline text-fg">{old.name}</h3>
          <Sample
            name="Classic {old.name}"
            spec={old.spec}
            scheme={old.mode}
            palette={composePalette(old.spec, old.mode, old.colours)}
          />
        </div>
      {/each}
    </div>
  </Block>
</Page>

<style>
  .facts,
  .dots {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
  }
  .dots {
    gap: var(--space-1);
  }
  .dots span {
    width: 0.75rem;
    height: 0.75rem;
    border-radius: 50%;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
    gap: var(--gap-card);
  }
  .old {
    display: grid;
    gap: var(--gap-row);
    min-width: 0;
  }
</style>
