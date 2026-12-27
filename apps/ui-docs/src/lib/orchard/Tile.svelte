<script lang="ts">
  import { StatusDot, type StatusMeta } from '@orchardlabs/ui';
  import { Box, Database } from 'lucide-svelte';

  let {
    kind,
    status,
    size = '2rem'
  }: { kind: 'app' | 'database'; status?: StatusMeta; size?: string } = $props();

  const Icon = $derived(kind === 'app' ? Box : Database);
</script>

<span class="tile" style:width={size} style:height={size}>
  <Icon size={16} aria-hidden="true" />
  {#if status}<span class="dot"><StatusDot meta={status} size={8} label={status.label} /></span
    >{/if}
</span>

<style>
  .tile {
    position: relative;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: linear-gradient(var(--bg-surface), var(--neutral-2));
    box-shadow:
      inset 0 0 0 0.5px var(--border-strong),
      0 1px 2px color-mix(in oklab, var(--neutral-10) 8%, transparent);
    color: var(--text-muted);
  }
  .dot {
    position: absolute;
    right: -0.1875rem;
    bottom: -0.1875rem;
    display: flex;
    padding: 0.125rem;
    border-radius: 50%;
    background: var(--bg-surface);
  }
</style>
