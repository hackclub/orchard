<script lang="ts">
  import source from '../../../../packages/ui/docs/rules.md?raw';
  import { Button, Tabs } from '@orchardlabs/ui';
  import CopyButton from '$lib/CopyButton.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Frame from '$lib/Frame.svelte';
  import RuleList from '$lib/RuleList.svelte';
  import { componentGroups } from '$lib/nav';
  import { codeOf, pageOf } from '$lib/pages';
  import { ruleGroups } from '$lib/rules';
  import { useSheet } from '$lib/sheet';

  useSheet();

  const starts = {
    prompt: {
      text: 'Build this with @orchardlabs/ui. First read AGENTS.md and docs/rules.md in node_modules/@orchardlabs/ui, and follow every rule.',
      copy: 'Copy prompt'
    },
    install: { text: 'pnpm add @orchardlabs/ui --workspace', copy: 'Copy install command' }
  };
  let start = $state<keyof typeof starts>('prompt');

  const FIRST = ['Layout', 'Emphasis', 'Behavior', 'Writing'];
  const first = FIRST.flatMap((title) => ruleGroups.filter((group) => group.title === title));
  const total = ruleGroups.reduce((sum, { rules }) => sum + rules.length, 0);
</script>

<svelte:head><title>Orchard UI</title></svelte:head>

<h1 class="text-display text-fg">Orchard UI</h1>

<div class="start">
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
</div>

<section class="mt-14" id="rules" aria-labelledby="rules-heading">
  <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
    <h2 id="rules-heading" class="text-title-1 text-fg">Rules</h2>
    <div class="flex gap-2">
      <CopyText text={source} label="Copy rules" />
      <Button href="/rules">All {total} rules</Button>
    </div>
  </div>
  <RuleList groups={first} />
</section>

<div id="components">
  {#each componentGroups as group (group.id)}
    <section class="mt-16" aria-labelledby="{group.id}-heading">
      <h2 id="{group.id}-heading" class="text-title-1 text-fg">{group.title}</h2>
      {#each group.items as item (item.href)}
        {@const Variations = pageOf(item.href)}
        <article class="part" id={item.href.split('/').at(-1)}>
          <h3 class="text-title-2"><a href={item.href}>{item.title}</a></h3>
          <Frame code={codeOf(item.href)} label={item.title}>
            {#if Variations}<Variations />{/if}
          </Frame>
        </article>
      {/each}
    </section>
  {/each}
</div>

<style>
  .start {
    display: grid;
    gap: 0.75rem;
    margin-top: 1.5rem;
  }
  .command {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    min-height: 4.5rem;
    padding: 0.75rem 0.75rem 0.75rem 1.25rem;
    border-radius: var(--radius-card);
    background: var(--code-ground);
  }
  .command code {
    font-family: var(--font-mono);
    font-size: var(--text-callout);
    line-height: 1.375rem;
    overflow-wrap: anywhere;
  }
  #rules,
  #components,
  .part {
    scroll-margin-top: 5rem;
  }
  .part {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
    margin-top: 2.5rem;
  }
  .part a {
    color: var(--text-default);
    text-decoration: underline transparent;
    text-underline-offset: 4px;
  }
  .part a:hover {
    text-decoration-color: currentColor;
  }
</style>
