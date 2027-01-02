<script lang="ts">
  import Spinner from '../content/Spinner.svelte';
  import MiddleTruncate from './MiddleTruncate.svelte';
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

<section class="step" data-scheme="light">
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
        {#if address}<div class="address"><MiddleTruncate text={address} /></div>{/if}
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
  .step[data-scheme] {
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
    --focus-ring: color-mix(in oklab, var(--setup-ink) 60%, transparent);
    --focus-ring-color: color-mix(in oklab, var(--setup-ink) 60%, transparent);
    --neutral-raised: var(--setup-paper);
    --ink: var(--setup-ink);
    --console-bg: var(--setup-paper);
    --console-edge: var(--setup-line);
    color: var(--setup-ink);
  }
  :global(html.contrast-high) .step[data-scheme] {
    --border-default: var(--setup-ink-faint);
    --border-strong: var(--setup-ink-soft);
  }
  @media (prefers-contrast: more) {
    .step[data-scheme] {
      --border-default: var(--setup-ink-faint);
      --border-strong: var(--setup-ink-soft);
    }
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
    max-width: 29ch;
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
    margin-top: calc(var(--space-6) + var(--space-1));
  }
  .fields {
    display: grid;
    gap: var(--space-3);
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
    border: 0;
    border-radius: var(--radius-field);
    corner-shape: var(--corner-capsule);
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
    gap: var(--space-1);
    margin-top: var(--space-8);
  }
  .acts > :global(*) {
    width: 100%;
  }
  @media (max-height: 47.5rem) {
    .body {
      margin-top: var(--space-5);
    }
    .acts {
      margin-top: var(--space-6);
    }
  }
</style>
