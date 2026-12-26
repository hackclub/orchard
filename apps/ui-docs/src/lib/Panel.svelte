<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    text,
    width = '17rem',
    pad = true,
    children,
    footer
  }: {
    title?: string;
    text?: string;
    width?: string;
    pad?: boolean;
    children?: Snippet;
    footer?: Snippet;
  } = $props();
</script>

<div
  class="grid w-full gap-3 rounded-panel border border-edge bg-raised text-left shadow-[var(--shadow-floating)] {pad
    ? 'p-4'
    : 'p-1.5'}"
  style:max-width={width}
>
  {#if title}
    <div class="grid gap-1">
      <p class="text-headline text-fg">{title}</p>
      {#if text}<p class="text-callout text-muted">{text}</p>{/if}
    </div>
  {/if}
  {@render children?.()}
  {#if footer}<div class="flex justify-end gap-2">{@render footer()}</div>{/if}
</div>
