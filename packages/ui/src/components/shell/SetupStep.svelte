<script lang="ts">
  import Spinner from '../content/Spinner.svelte';
  import { fadeAdded } from './motion';
  import Swap from './Swap.svelte';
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
  <Swap key={status}
    >{#if status}<p class="line status">{status}</p>{/if}</Swap
  >
  <Swap key={typeof text === 'string' ? text : !!text}>
    {#if text}
      <p class="line">
        {#if typeof text === 'string'}{text}{:else}{@render text()}{/if}
      </p>
    {/if}
  </Swap>
  <Swap key={busy}>
    {#if busy}
      <div class="body busy"><Spinner size={20} /></div>
    {:else if address || children}
      <div class="body" class:fields>
        {#if address}<div class="address">{address}</div>{/if}
        {@render children?.()}
      </div>
    {/if}
  </Swap>
  <Swap key={!!result}>
    {#if result}<div class="result" {@attach fadeAdded}>{@render result()}</div>{/if}
  </Swap>
  <div class="deeds">
    <Swap key={!!actions}>
      {#if actions}<div class="acts" {@attach fadeAdded}>{@render actions()}</div>{/if}
    </Swap>
  </div>
  <Swap key={!!note}
    >{#if note}<p class="line">{@render note()}</p>{/if}</Swap
  >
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
    --focus-ring: color-mix(in oklab, var(--setup-crimson) 80%, transparent);
    --focus-ring-color: var(--setup-crimson);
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
    font-size: var(--text-title-2);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title);
    line-height: var(--lh-title-2);
    color: var(--setup-ink);
  }
  .line {
    margin: var(--space-2) auto 0;
    max-width: 32ch;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    text-wrap: pretty;
    color: var(--setup-ink-soft);
  }
  .status {
    max-width: 34ch;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .body {
    margin-top: var(--gap-group);
  }
  .fields {
    display: grid;
    gap: var(--gap-field);
    text-align: left;
  }
  .busy {
    display: flex;
    justify-content: center;
    color: var(--setup-ink-soft);
  }
  .result {
    margin-top: var(--space-3);
    text-align: left;
  }
  .result:not(:has(> *)) {
    display: none;
  }
  .address {
    padding: var(--space-3);
    overflow: hidden;
    border: 1px solid var(--setup-line);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: rgba(255, 255, 255, 0.55);
    color: var(--setup-ink);
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-variant-ligatures: none;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .deeds {
    position: relative;
    z-index: 2;
  }
  .acts {
    display: flex;
    flex-direction: column;
    gap: var(--gap-control);
    margin-top: var(--gap-group);
  }
  .acts > :global(*) {
    width: 100%;
  }
  @media (max-height: 47.5rem) {
    .body {
      margin-top: var(--space-4);
    }
    .acts {
      margin-top: var(--space-5);
    }
  }
</style>
