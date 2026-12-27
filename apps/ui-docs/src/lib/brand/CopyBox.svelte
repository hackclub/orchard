<script lang="ts">
  import { Check, Copy, X } from 'lucide-svelte';

  const options = [
    { id: 'install', label: 'Install', text: 'pnpm add @orchardlabs/ui --workspace' },
    {
      id: 'prompt',
      label: 'Prompt',
      text: 'Build me a booking app with @orchardlabs/ui. Read its AGENTS.md first.'
    }
  ];

  let mode = $state('install');
  let status = $state<'idle' | 'copied' | 'failed'>('idle');
  let timer: ReturnType<typeof setTimeout> | undefined;

  const current = $derived(options.find(({ id }) => id === mode) ?? options[0]);
  const label = $derived(
    status === 'copied'
      ? 'Copied'
      : status === 'failed'
        ? 'Copy failed'
        : mode === 'install'
          ? 'Copy install command'
          : 'Copy prompt'
  );
  const Icon = $derived(status === 'copied' ? Check : status === 'failed' ? X : Copy);

  async function copy() {
    try {
      await navigator.clipboard.writeText(current.text);
      status = 'copied';
    } catch {
      status = 'failed';
    }
    clearTimeout(timer);
    timer = setTimeout(() => (status = 'idle'), status === 'copied' ? 1500 : 4000);
  }
</script>

<div class="grid w-full max-w-[25rem] grid-cols-1 gap-2">
  <div
    class="flex items-center gap-2 text-title-3 font-normal"
    role="group"
    aria-label="Start with"
  >
    {#each options as option, i (option.id)}
      {#if i}<span class="opacity-50" aria-hidden="true">/</span>{/if}
      <button
        type="button"
        class="tab"
        aria-pressed={mode === option.id}
        onclick={() => {
          mode = option.id;
          status = 'idle';
        }}>{option.label}</button
      >
    {/each}
  </div>
  <div class="box flex min-h-16 items-center gap-3 pr-2 pl-4">
    {#if mode === 'install'}
      <code class="min-w-0 flex-1 overflow-x-auto py-3 font-mono text-callout whitespace-nowrap"
        >{current.text}</code
      >
    {:else}
      <p class="min-w-0 flex-1 py-3 text-body">{current.text}</p>
    {/if}
    <button type="button" class="copy" aria-label={label} title={label} onclick={copy}>
      <Icon size={16} aria-hidden="true" />
    </button>
  </div>
</div>

<style>
  .box {
    border-radius: 0.5rem;
    background: var(--brand-deep);
    color: white;
  }
  code {
    scrollbar-width: none;
  }
  .tab,
  .copy {
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }
  .tab {
    padding: 0.25rem 0;
    font: inherit;
    text-decoration: underline transparent;
    text-underline-offset: 4px;
  }
  .tab[aria-pressed='true'] {
    text-decoration-color: currentColor;
  }
  .copy {
    display: grid;
    flex: none;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.375rem;
  }
  .copy:hover {
    background: rgb(255 255 255 / 0.14);
  }
  .tab:focus-visible,
  .copy:focus-visible {
    outline: 2px solid white;
    outline-offset: 2px;
    border-radius: 0.375rem;
  }
</style>
