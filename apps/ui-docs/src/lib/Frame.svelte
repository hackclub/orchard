<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Button } from '@orchardlabs/ui';
  import Code from './Code.svelte';
  import CopyButton from './CopyButton.svelte';

  let {
    code,
    label = '',
    center = false,
    children
  }: { code?: string; label?: string; center?: boolean; children: Snippet } = $props();

  let open = $state(false);
</script>

<div class="frame-box">
  <div class={center ? 'center' : 'sheet'}>{@render children()}</div>
  {#if code}
    <div class="source" data-open={open || undefined}>
      {#if open}
        <div class="copy"><CopyButton text={code} label="Copy code" /></div>
        <div class="full" tabindex="0" role="region" aria-label="{label} code"><Code {code} /></div>
      {:else}
        <div class="peek" aria-hidden="true" data-allow-clip>
          <Code {code} />
        </div>
        <div class="more">
          <Button size="sm" aria-label="View code, {label}" onclick={() => (open = true)}
            >View code</Button
          >
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .frame-box {
    min-width: 0;
    overflow: clip;
    border: 1px solid var(--border-default);
    border-radius: var(--radius-card);
  }
  .sheet,
  .center {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 2rem;
    padding: 1.5rem;
  }
  .center {
    place-items: center;
    min-height: 18rem;
  }
  .source {
    position: relative;
    border-top: 1px solid var(--border-default);
    background: var(--code-ground);
  }
  .peek {
    height: 5rem;
    padding: 1rem 1.5rem;
    overflow: hidden;
    mask-image: linear-gradient(black, transparent);
  }
  .more {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
  .more :global(.button) {
    background: var(--page);
    box-shadow: var(--shadow-raised);
  }
  .full {
    max-height: 28rem;
    padding: 1rem 3.5rem 1rem 1.5rem;
    overflow: auto;
  }
  .full:focus-visible {
    outline-offset: -2px;
  }
  .copy {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    z-index: 1;
  }
</style>
