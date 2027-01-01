<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button, tip } from '@orchardlabs/ui';
  import { resolveTheme, themeVars } from '@orchardlabs/ui/tokens';
  import { Play } from 'lucide-svelte';
  import Block from '$lib/Block.svelte';
  import Page from '$lib/Page.svelte';
  import { theme } from '$lib/theme.svelte';
  import { show } from '../components/forms/pseudo';

  const schemes = ['light', 'dark'] as const;
  type Scheme = (typeof schemes)[number];

  const scales = ['neutral', 'accent', 'red', 'amber', 'green', 'blue'];
  const steps = Array.from({ length: 10 }, (_, i) => i + 1);
  const semantic = [
    {
      group: 'Text',
      names: ['text-default', 'text-muted', 'text-faint', 'text-link', 'text-on-accent']
    },
    {
      group: 'Background',
      names: ['bg-app', 'bg-surface', 'bg-raised', 'bg-sunken', 'bg-hover', 'bg-active']
    },
    {
      group: 'Status',
      names: ['status-success', 'status-warning', 'status-error', 'status-info', 'status-neutral']
    },
    {
      group: 'Status background',
      names: ['status-success-bg', 'status-warning-bg', 'status-error-bg', 'status-info-bg']
    },
    { group: 'Border', names: ['border-default', 'border-strong'] }
  ];
  const type = [
    'hero',
    'display',
    'title-1',
    'title-2',
    'title-3',
    'headline',
    'body',
    'callout',
    'subhead',
    'footnote',
    'caption',
    'micro'
  ];
  const space = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];
  const gaps = [
    'hint',
    'control',
    'label',
    'related',
    'row',
    'field',
    'card',
    'group',
    'page-title',
    'section',
    'page-end'
  ];
  const pageWidths = ['narrow', 'default', 'wide'];
  const radii = [
    'floor',
    'mark-sm',
    'mark',
    'control-sm',
    'control',
    'control-lg',
    'strip',
    'panel',
    'card',
    'sheet'
  ];
  const capsule = (name: string) => /^(mark|control|strip)/.test(name);
  const elevations = [0, 1, 2, 3, 4];
  const shadows = ['raised', 'lifted', 'floating', 'overlay'];
  const durations = ['dur-fast', 'dur-base'];

  let moved = $state(false);

  const varsOf = (scheme: Scheme) =>
    Object.entries(themeVars(resolveTheme(theme.overrides), scheme))
      .map(([name, value]) => `${name}: ${value}`)
      .join('; ');
</script>

<svelte:head><title>Tokens - Orchard Design System</title></svelte:head>

{#snippet section(id: string, title: string, body: Snippet, action?: Snippet)}
  <Block {title} {id} actions={action}>{@render body()}</Block>
{/snippet}

{#snippet pair(demo: Snippet)}
  <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
    {#each schemes as scheme (scheme)}
      <div
        data-specimen
        data-scheme={scheme}
        style={varsOf(scheme)}
        class="grid min-w-0 content-start gap-(--gap-field) overflow-clip rounded-card bg-app p-5 text-fg shadow-[var(--elev-1)]"
      >
        <h3 class="text-callout font-medium text-muted">{scheme === 'dark' ? 'Dark' : 'Light'}</h3>
        {@render demo()}
      </div>
    {/each}
  </div>
{/snippet}

{#snippet scaleRows()}
  <ul class="grid gap-3">
    {#each scales as scale (scale)}
      <li class="grid gap-1">
        <code class="font-mono text-caption text-muted">{scale}</code>
        <span class="grid grid-cols-10 overflow-hidden rounded-control">
          {#each steps as step (step)}
            <span
              class="h-9"
              style:background="var(--{scale}-{step})"
              {@attach tip(() => `--${scale}-${step}`)}
            ></span>
          {/each}
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet semanticRows()}
  <div class="grid grid-cols-1 gap-6">
    {#each semantic as set (set.group)}
      <div>
        <h4 class="mb-2 text-callout font-medium text-fg">{set.group}</h4>
        <ul class="grid gap-2">
          {#each set.names as name (name)}
            <li class="flex items-center gap-2">
              <span
                class="size-5 shrink-0 rounded-mark shadow-(--elev-1)"
                style:background="var(--{name})"
              ></span>
              <code class="min-w-0 truncate font-mono text-caption text-muted">{name}</code>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </div>
{/snippet}

{#snippet colorScales()}{@render pair(scaleRows)}{/snippet}
{#snippet semanticColors()}{@render pair(semanticRows)}{/snippet}

{#snippet typeScale()}
  <div class="mb-8 grid gap-4 sm:grid-cols-2">
    {#each [{ name: 'Allo', use: 'Everything people read', font: 'var(--font-sans)' }, { name: 'JetBrains Mono', use: 'Code, logs and terminals', font: 'var(--font-mono)' }] as face (face.name)}
      <div class="rounded-card bg-surface p-5 shadow-[var(--elev-1)]" style:font-family={face.font}>
        <p class="text-title-1 text-fg">{face.name}</p>
        <p class="mt-1 text-body text-muted">{face.use}</p>
        <p class="mt-4 text-title-3 font-normal text-fg">AaBbCcDdEeFfGg 0123456789</p>
      </div>
    {/each}
  </div>
  <ul class="border-t border-edge">
    {#each type as name (name)}
      <li
        class="grid items-baseline gap-x-6 gap-y-1 border-b border-edge py-3 sm:grid-cols-[7rem_minmax(0,1fr)]"
      >
        <code class="font-mono text-caption text-muted">{name}</code>
        <span
          class="truncate"
          style:font-size="var(--text-{name})"
          style:line-height="var(--lh-{name})"
          style:letter-spacing="var(--track-{name})"
          style:font-weight="var(--wt-{name})">Deploy</span
        >
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet spacing()}
  <ul class="grid gap-3">
    {#each space as n (n)}
      <li class="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-6">
        <code class="font-mono text-caption text-muted">space-{n}</code>
        <span class="h-3 rounded-floor bg-accent" style:width="var(--space-{n})"></span>
      </li>
    {/each}
  </ul>
  <ul class="mt-8 grid gap-3">
    {#each gaps as name (name)}
      <li class="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-6">
        <code class="font-mono text-caption text-muted">gap-{name}</code>
        <span class="flex" style:gap="var(--gap-{name})">
          <span class="size-6 rounded-mark bg-active"></span>
          <span class="size-6 rounded-mark bg-active"></span>
        </span>
      </li>
    {/each}
  </ul>
  <ul class="mt-8 grid gap-3">
    {#each pageWidths as name (name)}
      <li class="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-6">
        <code class="font-mono text-caption text-muted">page-{name}</code>
        <span class="rounded-mark bg-active">
          <span
            class="block page-measure h-6 rounded-mark bg-accent"
            style:--page-w="calc(var(--page-{name}) / 6)"
          ></span>
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet radius()}
  <ul class="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-5">
    {#each radii as name (name)}
      <li class="grid gap-2">
        <span
          class="block h-24 shadow-(--elev-1) bg-surface"
          style:border-radius={capsule(name)
            ? `var(--radius-${name})`
            : `calc(var(--radius-${name}) * var(--corner-scale))`}
          style:corner-shape="var({capsule(name) ? '--corner-capsule' : '--corner'})"
        ></span>
        <code class="font-mono text-caption text-muted">radius-{name}</code>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet elevationRows()}
  <ul class="grid grid-cols-2 gap-x-6 gap-y-7 pb-3">
    {#each elevations as n (n)}
      <li class="grid gap-3">
        <span
          class="block h-20 rounded-card"
          style:background={n ? `var(--elev-bg-${n})` : 'var(--bg-app)'}
          style:box-shadow="var(--elev-{n})"
        ></span>
        <code class="font-mono text-caption text-fg">elev-{n}</code>
      </li>
    {/each}
    {#each shadows as name (name)}
      <li class="grid gap-3">
        <span class="block h-20 rounded-card bg-surface" style:box-shadow="var(--shadow-{name})"
        ></span>
        <code class="font-mono text-caption text-fg">shadow-{name}</code>
      </li>
    {/each}
  </ul>
{/snippet}
{#snippet elevation()}{@render pair(elevationRows)}{/snippet}

{#snippet play()}
  <Button size="sm" icon={Play} onclick={() => (moved = !moved)}>Play motion</Button>
{/snippet}
{#snippet motion()}
  <ul class="grid gap-3">
    {#each durations as name (name)}
      <li class="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-6">
        <code class="font-mono text-caption text-muted">{name}</code>
        <span class="track rounded-control-lg shadow-(--elev-1) bg-surface p-1">
          <span
            class="puck"
            class:moved
            data-testid="puck-{name}"
            style:transition-duration="var(--{name})"
          ></span>
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet focusRow()}
  <div class="flex justify-center py-6" inert {@attach show('focus', '.button')}>
    <Button>Save changes</Button>
  </div>
{/snippet}
{#snippet focus()}{@render pair(focusRow)}{/snippet}

<Page title="Tokens">
  {@render section('scales', 'Colour scales', colorScales)}
  {@render section('semantic', 'Semantic colours', semanticColors)}
  {@render section('type', 'Type', typeScale)}
  {@render section('spacing', 'Spacing', spacing)}
  {@render section('radius', 'Corners', radius)}
  {@render section('elevation', 'Elevation', elevation)}
  {@render section('motion', 'Motion', motion, play)}
  {@render section('focus', 'Focus ring', focus)}
</Page>

<style>
  .track {
    display: block;
    container-type: inline-size;
  }
  .puck {
    display: block;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: var(--accent);
    transition: transform var(--ease-out);
  }
  .moved {
    transform: translateX(calc(100cqw - 1.5rem));
  }
</style>
