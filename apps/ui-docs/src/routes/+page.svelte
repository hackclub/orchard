<script lang="ts">
  import source from '../../../../packages/ui/docs/rules.md?raw';
  import {
    Button,
    IconButton,
    StatusBadge,
    StatusDot,
    Switch,
    Tabs,
    resourceStatus
  } from '@orchardlabs/ui';
  import { Box, Play } from 'lucide-svelte';
  import Block from '$lib/Block.svelte';
  import CopyButton from '$lib/CopyButton.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Page from '$lib/Page.svelte';
  import RuleList from '$lib/RuleList.svelte';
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
  <div class="flex flex-wrap items-center gap-3">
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
      variant="underline"
      bind:value={start}
      tabs={[
        { id: 'prompt', label: 'Prompt' },
        { id: 'install', label: 'Install' }
      ]}
    />
    <div class="command">
      <code>{starts[start].text}</code>
      <CopyButton text={starts[start].text} label={starts[start].copy} size="md" />
    </div>
  </Block>

  <div class="tiles">
    {#each [{ title: 'Components', href: '/components', art: components }, { title: 'Colors and tokens', href: '/tokens', art: colors }, { title: 'Motion', href: '/motion', art: motion }, { title: 'Screens', href: '/screens/your-apps', art: screens }] as tile (tile.href)}
      <div class="tile">
        <div class="art" inert aria-hidden="true">{@render tile.art()}</div>
        <a href={tile.href} class="text-headline text-fg">{tile.title}</a>
      </div>
    {/each}
  </div>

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
    gap: 0.75rem;
    min-height: 4.5rem;
    margin-top: 0.75rem;
    padding: 0.75rem 0.75rem 0.75rem 1.25rem;
    border: 1px solid var(--border-default);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
  }
  .command code {
    font-family: var(--font-mono);
    font-size: var(--text-callout);
    line-height: 1.375rem;
    overflow-wrap: anywhere;
  }
  .tiles {
    display: grid;
    gap: 1px;
    border-top: 1px solid var(--border-default);
    background: var(--border-default);
  }
  .tile {
    position: relative;
    display: grid;
    grid-template-rows: 1fr auto;
    gap: 1rem;
    min-width: 0;
    min-height: 13rem;
    padding: 1.5rem var(--page-x);
    background: var(--page);
  }
  .tile a {
    text-decoration: none;
  }
  .tile a::after {
    position: absolute;
    inset: 0;
    content: '';
  }
  .tile:hover {
    background: var(--bg-surface);
  }
  .tile a:focus-visible {
    outline: none;
  }
  .tile a:focus-visible::after {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  .art {
    display: grid;
    align-items: center;
  }
  .hue {
    width: 2rem;
    height: 4.5rem;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .track {
    container-type: inline-size;
    max-width: 18rem;
    padding: 0.375rem;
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
  .tile:hover .puck {
    transform: translateX(calc(100cqi - 2rem));
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    max-width: 20rem;
    padding: 0.875rem 1rem;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    color: var(--text-muted);
  }
  @media (width >= 60rem) {
    .tiles {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
