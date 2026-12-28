<script lang="ts">
  import { untrack } from 'svelte';
  import type { RuleGroup } from './rules';
  import { listed, slug } from './contents.svelte';

  let { groups, contents = false }: { groups: RuleGroup[]; contents?: boolean } = $props();

  untrack(() => {
    if (contents) for (const { title } of groups) listed({ id: slug(title), title });
  });
</script>

{#each groups as group (group.title)}
  <section
    class:group={!contents}
    id={contents ? slug(group.title) : undefined}
    aria-label={group.title}
  >
    {#if contents}
      <h2 class="text-title-2 text-fg">{group.title}</h2>
    {:else}
      <h3 class="text-title-3 text-fg">{group.title}</h3>
    {/if}
    <ul>
      {#each group.rules as rule (rule.id)}
        <li id={rule.id}>
          <p>
            {#each rule.parts as part, i (i)}{#if part.code}<code class="code-chip"
                  >{part.text}</code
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
    margin-top: var(--space-8);
  }
  ul {
    margin-top: var(--gap-row);
    border-top: 1px solid var(--border-default);
  }
  li {
    display: grid;
    gap: var(--space-1) var(--space-8);
    padding: 0.75rem 0;
    border-bottom: 1px solid var(--border-default);
  }
  p {
    max-width: 72ch;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    text-wrap: pretty;
  }
  .id {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-body);
    font-variant-numeric: tabular-nums;
  }
  @media (width >= 48rem) {
    li {
      grid-template-columns: minmax(0, 1fr) auto;
    }
  }
</style>
