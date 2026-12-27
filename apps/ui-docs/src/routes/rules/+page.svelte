<script lang="ts">
  import { Button } from '@orchardlabs/ui';
  import { FileText } from 'lucide-svelte';
  import { ruleGroups } from '$lib/rules';
</script>

<svelte:head><title>Rules - Orchard UI</title></svelte:head>

<div class="flex flex-wrap items-center justify-between gap-3">
  <h1 class="text-display text-fg">Rules</h1>
  <Button icon={FileText} href="/docs/rules.md" data-sveltekit-reload>Open as text</Button>
</div>

{#each ruleGroups as group (group.title)}
  <section class="mt-10" aria-label={group.title}>
    <h2 class="mb-4 text-title-2 text-fg">{group.title}</h2>
    <ul class="list">
      {#each group.rules as rule (rule.id)}
        <li class="rule" id={rule.id}>
          <span class="text-callout text-muted tabular-nums">{rule.id}</span>
          <p class="text-body text-pretty text-fg">
            {#each rule.parts as part, i (i)}{#if part.code}<code>{part.text}</code
                >{:else}{part.text}{/if}{/each}
          </p>
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  .list {
    overflow: clip;
    border-radius: calc(var(--radius-widget) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .rule {
    display: grid;
    gap: 0.25rem;
    padding: 0.875rem 1.25rem;
    scroll-margin-top: 5rem;
  }
  .rule + .rule {
    border-top: 1px solid var(--border-default);
  }
  .rule p {
    max-width: 80ch;
  }
  code {
    padding: 0.0625rem 0.25rem;
    border-radius: var(--radius-floor);
    background: var(--bg-active);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    overflow-wrap: anywhere;
  }
  @media (width >= 60rem) {
    .rule {
      grid-template-columns: 8.5rem minmax(0, 1fr);
      align-items: baseline;
      gap: 2.5rem;
    }
  }
</style>
