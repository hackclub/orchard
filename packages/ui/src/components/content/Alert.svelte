<script lang="ts">
  import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-svelte';
  import { ui } from '../../config.svelte';
  import type { AlertProps } from '../../contracts';

  let {
    tone = 'info',
    title = undefined,
    icon = undefined,
    actions = undefined,
    children = undefined,
    dismissible = false,
    ondismiss = undefined,
    class: className = ''
  }: AlertProps = $props();

  const DEFAULT_ICONS = {
    error: CircleAlert,
    warning: TriangleAlert,
    info: Info,
    success: CircleCheck
  } as const;
  const DefaultIcon = $derived(DEFAULT_ICONS[tone]);

  const identity = $derived(`${tone}:${title ?? ''}`);
  let dismissed = $state<string | null>(null);

  function dismiss() {
    dismissed = identity;
    ondismiss?.();
  }
</script>

{#if dismissed !== identity}
  <div class="notice notice--{tone} {className}" role={tone === 'error' ? 'alert' : 'status'}>
    {#if ui.refined}
      <div class="main">
        {@render message()}
        {#if dismissible && !actions}{@render close()}{/if}
      </div>
    {:else}
      {@render message()}
    {/if}
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
    {#if dismissible && (actions || !ui.refined)}{@render close()}{/if}
  </div>
{/if}

{#snippet message()}
  <span class="icon" aria-hidden="true">
    {#if icon}{@render icon()}{:else}<DefaultIcon size={16} />{/if}
  </span>
  <div class="content">
    {#if title}<p class="title">{title}</p>{/if}
    {#if children}<div class="body">{@render children()}</div>{/if}
  </div>
{/snippet}

{#snippet close()}
  <button type="button" class="dismiss" aria-label="Dismiss" title="Dismiss" onclick={dismiss}>
    <X size={16} />
  </button>
{/snippet}

<style>
  .notice {
    display: flex;
    align-items: flex-start;
    gap: 0.625rem;
    padding: 0.875rem;
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: inset 0 0 0 1px var(--tone-border);
    background: var(--tone-bg);
    color: var(--text-default);
  }
  .notice--info {
    --tone-bg: var(--blue-2);
    --tone-border: var(--blue-4);
    --tone-fg: var(--blue-9);
  }
  .notice--success {
    --tone-bg: var(--green-2);
    --tone-border: var(--green-4);
    --tone-fg: var(--green-9);
  }
  .notice--warning {
    --tone-bg: var(--amber-2);
    --tone-border: var(--amber-4);
    --tone-fg: var(--amber-9);
  }
  .notice--error {
    --tone-bg: var(--red-2);
    --tone-border: var(--red-4);
    --tone-fg: var(--red-9);
  }
  .main {
    display: flex;
    flex: 1 1 14rem;
    align-items: flex-start;
    align-self: flex-start;
    gap: 0.625rem;
    min-width: 0;
  }
  .icon {
    display: flex;
    flex-shrink: 0;
    align-self: flex-start;
    margin-top: calc(0.5cap - 8px);
    color: var(--tone-fg);
    font-size: var(--text-body);
  }
  .content {
    display: flex;
    flex: 1 1 12rem;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    overflow-wrap: anywhere;
  }
  .title,
  .body {
    text-box: trim-both cap alphabetic;
  }
  .title {
    font-weight: var(--weight-semibold);
  }
  .body {
    color: var(--text-muted);
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
    align-self: center;
  }
  .dismiss {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    margin: -0.5rem;
    padding: 0;
    border: 0;
    background: none;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    color: var(--text-muted);
    cursor: pointer;
    transition: background-color var(--dur-fast) ease;
  }
  .actions + .dismiss {
    margin-left: 0;
  }
  .dismiss:hover {
    background: var(--float-hover);
    color: var(--text-default);
  }
  .dismiss:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  .notice {
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0.75rem 0.625rem;
  }
  .actions {
    flex-shrink: 1;
    flex-wrap: wrap;
    align-self: auto;
    min-width: 0;
  }
</style>
