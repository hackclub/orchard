<script lang="ts">
  import type { RuleGroup } from './rules';

  let { groups }: { groups: RuleGroup[] } = $props();
</script>

{#each groups as group (group.title)}
  <section class="group" aria-label={group.title}>
    <h3 class="text-title-3 text-fg">{group.title}</h3>
    <ul>
      {#each group.rules as rule (rule.id)}
        <li id={rule.id}>
          <p>
            {#each rule.parts as part, i (i)}{#if part.code}<code>{part.text}</code
                >{:else}{part.text}{/if}{/each}
          </p>
          <span class="id">{rule.id}</span>
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  .group + .group {
    margin-top: 2.5rem;
  }
  ul {
    margin-top: 0.75rem;
    border-top: 1px solid var(--border-default);
  }
  li {
    display: grid;
    gap: 0.25rem 2rem;
    padding: 0.75rem 0;
    border-bottom: 1px solid var(--border-default);
    scroll-margin-top: 5rem;
  }
  p {
    max-width: 80ch;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: 1.375rem;
    text-wrap: pretty;
  }
  .id {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: 1.375rem;
    font-variant-numeric: tabular-nums;
  }
  code {
    padding: 0.0625rem 0.25rem;
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
    overflow-wrap: anywhere;
  }
  @media (width >= 48rem) {
    li {
      grid-template-columns: minmax(0, 1fr) auto;
    }
  }
</style>
