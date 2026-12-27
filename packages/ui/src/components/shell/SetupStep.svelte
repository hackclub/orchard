<script lang="ts">
  import Spinner from '../content/Spinner.svelte';
  import type { SetupStepProps } from './types';

  let {
    title,
    status = undefined,
    text = undefined,
    address = undefined,
    fields = false,
    busy = false,
    children = undefined,
    result = undefined,
    actions = undefined,
    note = undefined
  }: SetupStepProps = $props();
</script>

<section class="step">
  <h2>{title}</h2>
  {#if status}<p class="status">{status}</p>{/if}
  {#if text}
    <p>
      {#if typeof text === 'string'}{text}{:else}{@render text()}{/if}
    </p>
  {/if}
  {#if busy}
    <div class="body busy"><Spinner size={20} /></div>
  {:else if address || children}
    <div class="body" class:fields>
      {#if address}<div class="address">{address}</div>{/if}
      {@render children?.()}
    </div>
  {/if}
  {#if result}<div class="result">{@render result()}</div>{/if}
  {#if actions}<div class="acts">{@render actions()}</div>{/if}
  {#if note}<p>{@render note()}</p>{/if}
</section>

<style>
  .step {
    --accent: var(--setup-crimson);
    --accent-7: var(--setup-crimson);
    --accent-9: var(--setup-crimson);
    --accent-10: var(--setup-crimson-deep);
    --accent-solid: var(--setup-crimson);
    --accent-solid-hover: var(--setup-crimson-deep);
    --accent-contrast: var(--setup-paper);
    --on-solid: var(--setup-paper);
    --text-on-accent: var(--setup-paper);
    --text-default: var(--setup-ink);
    --text-muted: var(--setup-ink-soft);
    --text-faint: var(--setup-ink-faint);
    --neutral-10: var(--setup-ink);
    --bg-surface: var(--setup-paper);
    --bg-raised: var(--setup-paper);
    --bg-sunken: var(--setup-paper-deep);
    --bg-hover: color-mix(in oklab, var(--setup-ink) 5%, transparent);
    --bg-active: color-mix(in oklab, var(--setup-ink) 8%, transparent);
    --border-default: var(--setup-line);
    --border-strong: color-mix(in oklab, var(--setup-ink) 22%, transparent);
    --focus-ring: 0 0 0 3px color-mix(in oklab, var(--setup-crimson) 28%, transparent);
    --neutral-raised: var(--setup-paper);
    color: var(--setup-ink);
  }
  :global(.dark) .step {
    --ink: var(--setup-ink);
    --skeleton-base: color-mix(in oklab, var(--setup-ink) 9%, transparent);
    --status-error: var(--setup-crimson-deep);
    --red-2: color-mix(in oklab, var(--setup-crimson) 7%, var(--setup-paper));
    --red-4: color-mix(in oklab, var(--setup-crimson) 24%, var(--setup-paper));
    --red-9: var(--setup-crimson-deep);
    --green-2: #def8e3;
    --green-4: #93f4af;
    --green-9: #237542;
    --console-bg: var(--setup-paper);
    --console-edge: var(--setup-line);
    --console-text: var(--setup-ink);
    --console-strong: var(--setup-ink);
    --console-faint: var(--setup-ink-soft);
    --console-hover: color-mix(in oklab, var(--setup-ink) 5%, transparent);
    --syntax-key: var(--setup-crimson-deep);
    --syntax-string: #237542;
    --syntax-number: #1f63b1;
    --syntax-literal: #1f63b1;
    --syntax-punct: var(--setup-ink-soft);
  }
  h2 {
    --rond: var(--rond-hero);
    margin: 0;
    font-size: 1.3125rem;
    font-weight: 600;
    letter-spacing: -0.012em;
    line-height: 1.25;
    color: var(--setup-ink);
  }
  .step > p {
    margin: 0.55rem auto 0;
    max-width: 29ch;
    font-size: 0.84375rem;
    line-height: 1.55;
    color: var(--setup-ink-soft);
  }
  .step > .status {
    max-width: 34ch;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: 0.71875rem;
    line-height: 1.6;
  }
  .body {
    margin-top: 1.7rem;
  }
  .fields {
    display: grid;
    gap: 0.75rem;
    text-align: left;
  }
  .busy {
    display: flex;
    justify-content: center;
    color: var(--setup-ink-soft);
  }
  .result {
    margin-top: 0.75rem;
    text-align: left;
  }
  .result:not(:has(> *)) {
    display: none;
  }
  .address {
    padding: 0.75rem 0.8rem;
    overflow: hidden;
    border: 1px solid var(--setup-line);
    border-radius: 0.75rem;
    background: rgba(255, 255, 255, 0.55);
    color: var(--setup-ink);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-variant-ligatures: none;
    font-size: 0.78125rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .acts {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-top: 1.9rem;
  }
  .acts > :global(*) {
    width: 100%;
  }
  @media (max-height: 47.5rem) {
    h2 {
      font-size: 1.1875rem;
    }
    .body {
      margin-top: 1.3rem;
    }
    .acts {
      margin-top: 1.4rem;
    }
  }
</style>
