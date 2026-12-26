<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Check, Copy } from 'lucide-svelte';

  type Prop = { name: string; type: string; default?: string; description: string };

  let {
    title,
    description,
    usage,
    props,
    children
  }: {
    title: string;
    description?: string;
    usage?: string;
    props?: Prop[];
    children: Snippet;
  } = $props();

  const defaults = $derived(!!props?.some((prop) => prop.default));

  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    if (!usage) return;
    await navigator.clipboard.writeText(usage);
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 1500);
  }
</script>

<svelte:head><title>{title} - Orchard UI</title></svelte:head>

<h1 class="text-title-1 text-fg">{title}</h1>
{#if description}
  <p class="mt-1 line-clamp-2 text-body text-muted">{description}</p>
{/if}

<section
  aria-label="{title} preview"
  class="mt-6 rounded-card border border-edge bg-surface p-4 md:p-6"
>
  {@render children()}
</section>

{#if usage}
  <section aria-labelledby="usage-heading" class="mt-8">
    <div class="flex items-center justify-between gap-2">
      <h2 id="usage-heading" class="text-title-3 text-fg">Usage</h2>
      <button
        type="button"
        class="inline-flex h-9 items-center gap-2 rounded-control border border-edge bg-surface px-3.5 text-body font-medium hover:bg-hover"
        aria-label="Copy usage"
        title="Copy usage"
        onclick={copy}
      >
        {#if copied}<Check size={16} />Copied{:else}<Copy size={16} />Copy{/if}
      </button>
    </div>
    <pre
      class="mt-3 overflow-x-auto rounded-card border border-edge bg-sunken p-4 font-mono text-caption"
      tabindex="0"
      aria-label="Usage code"><code>{usage}</code></pre>
  </section>
{/if}

{#if props?.length}
  <section aria-labelledby="props-heading" class="mt-8">
    <h2 id="props-heading" class="text-title-3 text-fg">Props</h2>
    <dl class="mt-3 rounded-card border border-edge lg:hidden">
      {#each props as prop, i (prop.name)}
        <div class="p-3 {i > 0 ? 'border-t border-edge' : ''}">
          <dt class="font-mono text-caption text-fg">{prop.name}</dt>
          <dd class="mt-1 text-callout">{prop.description}</dd>
          <dd class="mt-1 font-mono text-caption break-words text-muted">
            {prop.type}{prop.default ? `, default ${prop.default}` : ''}
          </dd>
        </div>
      {/each}
    </dl>
    <div
      class="mt-3 hidden overflow-x-auto rounded-card border border-edge lg:block"
      tabindex="0"
      role="region"
      aria-label="Props table"
    >
      <table class="w-full min-w-[32rem] border-collapse text-left text-callout">
        <thead class="bg-sunken text-muted">
          <tr>
            <th class="px-3 py-2 font-medium">Name</th>
            <th class="px-3 py-2 font-medium">Type</th>
            {#if defaults}<th class="px-3 py-2 font-medium">Default</th>{/if}
            <th class="px-3 py-2 font-medium">Description</th>
          </tr>
        </thead>
        <tbody>
          {#each props as prop (prop.name)}
            <tr class="border-t border-edge align-baseline">
              <td class="px-3 py-2 font-mono text-caption">{prop.name}</td>
              <td class="px-3 py-2 font-mono text-caption text-muted">{prop.type}</td>
              {#if defaults}
                <td class="px-3 py-2 font-mono text-caption text-muted">{prop.default ?? ''}</td>
              {/if}
              <td class="px-3 py-2">{prop.description}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
{/if}
