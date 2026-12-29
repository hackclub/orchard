<script lang="ts">
  import source from '../../../../packages/ui/docs/rules.md?raw';
  import {
    Button,
    IconButton,
    StatusBadge,
    StatusDot,
    Switch,
    Tabs,
    resize,
    resourceStatus
  } from '@orchardlabs/ui';
  import { Box, Play } from 'lucide-svelte';
  import Block from '$lib/Block.svelte';
  import CopyButton from '$lib/CopyButton.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Page from '$lib/Page.svelte';
  import RuleList from '$lib/RuleList.svelte';
  import Tiles from '$lib/Tiles.svelte';
  import { ruleGroups } from '$lib/rules';

  const starts = {
    prompt: {
      text: 'Build this with @orchardlabs/ui. First read AGENTS.md, docs/rules.md and docs/patterns.md in node_modules/@orchardlabs/ui, and follow every rule.',
      copy: 'Copy prompt'
    },
    install: { text: 'pnpm add @orchardlabs/ui --workspace', copy: 'Copy install command' }
  };
  let start = $state<keyof typeof starts>('prompt');

  const FIRST = ['Layout', 'Emphasis', 'Behavior', 'Motion', 'Writing'];
  const first = FIRST.flatMap((title) => ruleGroups.filter((group) => group.title === title));
  const total = ruleGroups.reduce((sum, { rules }) => sum + rules.length, 0);
  const hues = ['neutral', 'accent', 'red', 'amber', 'green', 'blue'];
</script>

<svelte:head><title>Orchard Design System</title></svelte:head>

{#snippet components()}
  <div class="flex flex-wrap items-center justify-center gap-3">
    <Button variant="primary">Deploy</Button>
    <IconButton icon={Play} label="Play" variant="secondary" />
    <Switch checked aria-label="Example" />
    <StatusBadge meta={resourceStatus('running')} />
  </div>
{/snippet}
{#snippet colors()}
  <div class="flex gap-3">
    {#each hues as hue (hue)}<span class="hue" style:background="var(--{hue}-7)"></span>{/each}
  </div>
{/snippet}
{#snippet motion()}
  <div class="track"><span class="puck"></span></div>
{/snippet}
{#snippet screens()}
  <div class="row">
    <Box size={16} aria-hidden="true" />
    <span class="flex-1 text-body font-medium text-fg">terra-client</span>
    <StatusDot meta={resourceStatus('running')} size={8} />
    <span class="text-callout">Running</span>
  </div>
{/snippet}

<Page title="Orchard Design System">
  <Block label="Get started">
    <Tabs
      label="Start with"
      bind:value={start}
      tabs={[
        { id: 'prompt', label: 'Prompt' },
        { id: 'install', label: 'Install' }
      ]}
    />
    <div class="command" data-surface="card" {@attach resize()}>
      {#key start}<code>{starts[start].text}</code>{/key}
      <CopyButton text={starts[start].text} label={starts[start].copy} size="md" />
    </div>
  </Block>

  <Tiles
    label="Parts"
    tiles={[
      { title: 'Components', href: '/components', picture: components },
      { title: 'Tokens', href: '/tokens', picture: colors },
      { title: 'Motion', href: '/motion', picture: motion },
      { title: 'Screens', href: '/screens/your-apps', picture: screens }
    ]}
  />

  <Block title="Rules" id="rules">
    {#snippet actions()}
      <CopyText text={source} label="Copy rules" />
      <Button href="/rules">All {total} rules</Button>
    {/snippet}
    <RuleList groups={first} />
  </Block>
</Page>

<style>
  .command {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    margin-top: var(--gap-row);
    padding: var(--space-3);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
  }
  .command code {
    font-family: var(--font-mono);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    overflow-wrap: anywhere;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  @starting-style {
    .command code {
      opacity: 0;
    }
  }
  .hue {
    width: 2rem;
    height: 4.5rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .track {
    container-type: inline-size;
    width: 15rem;
    max-width: 100%;
    padding: var(--space-1);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
  }
  .puck {
    display: block;
    width: 2rem;
    height: 2rem;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--accent);
    transition: transform var(--spring-glide-duration) var(--spring-glide);
  }
  :global(.tile:is(:focus-within)) .puck {
    transform: translateX(calc((100cqi - 2rem) * var(--motion-move)));
  }
  @media (hover: hover) and (pointer: fine) {
    :global(.tile:is(:hover)) .puck {
      transform: translateX(calc((100cqi - 2rem) * var(--motion-move)));
    }
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    box-sizing: border-box;
    width: 18rem;
    max-width: 100%;
    padding: var(--space-3) var(--space-4);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
    color: var(--text-muted);
  }
</style>
