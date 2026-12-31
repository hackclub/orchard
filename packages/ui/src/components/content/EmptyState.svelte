<script lang="ts">
  import { CloudOff, Inbox, SearchX, WifiOff } from '@lucide/svelte';
  import { online } from 'svelte/reactivity/window';
  import type { EmptyStateProps } from '../../contracts';
  import Icon from '../icons/Icon.svelte';
  import IconBox from '../icons/IconBox.svelte';
  import Button from '../forms/Button.svelte';
  import { appear, vanish } from './flow';

  const ICONS = { empty: Inbox, filtered: SearchX, error: CloudOff, offline: WifiOff };
  const OFFLINE = "You're offline. Reconnect, then try again.";

  let {
    title,
    description = undefined,
    kind: given = 'empty',
    size = 'md',
    icon = undefined,
    onretry = undefined,
    onclear = undefined,
    children = undefined,
    class: className = ''
  }: EmptyStateProps = $props();

  const kind = $derived(given === 'error' && online.current === false ? 'offline' : given);
  const failed = $derived(kind === 'error' || kind === 'offline');
  const line = $derived(kind === 'offline' ? OFFLINE : description);
  const said = $derived(line?.trim().replace(/\.$/, '') === title.trim().replace(/\.$/, ''));
</script>

<div
  class="empty empty--{size} {className}"
  data-empty={kind}
  role={failed ? 'alert' : undefined}
  in:appear
  out:vanish
>
  <div class="icon" aria-hidden="true">
    <IconBox size={size === 'sm' ? 40 : 48}>
      {#if icon && kind !== 'offline'}{@render icon()}{:else}<Icon icon={ICONS[kind]} />{/if}
    </IconBox>
  </div>
  <h3 class="title">{title}</h3>
  {#if line && !said}<p class="desc">{line}</p>{/if}
  {#if children || onretry || onclear}
    <div class="action">
      {#if onretry}<Button size={size === 'sm' ? 'sm' : 'md'} onclick={onretry}>Try again</Button
        >{/if}
      {#if onclear}<Button size={size === 'sm' ? 'sm' : 'md'} onclick={onclear}
          >Clear filters</Button
        >{/if}
      {@render children?.()}
    </div>
  {/if}
</div>

<style>
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--gap-hint);
    padding: var(--space-12) var(--space-6);
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .icon {
    display: flex;
    margin-bottom: var(--space-2);
    color: var(--text-muted);
  }
  .title {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    --rond: var(--rond-hero);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
    color: var(--text-default);
  }
  .desc {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    max-width: 44ch;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    color: var(--text-muted);
  }
  .action {
    display: flex;
    gap: var(--gap-related);
    margin-top: var(--space-4);
    flex-wrap: wrap;
    justify-content: center;
  }
  .empty--sm {
    padding: var(--space-6) var(--space-4);
  }
  .empty--sm .icon {
    margin-bottom: var(--space-1);
  }
  .empty--sm .title {
    --rond: initial;
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .empty--sm .desc {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .empty--sm .action {
    margin-top: var(--space-2);
  }
</style>
