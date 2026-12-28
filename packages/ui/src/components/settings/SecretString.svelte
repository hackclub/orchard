<script lang="ts">
  import { Check, Copy, Eye, EyeOff, X } from 'lucide-svelte';
  import { resize } from '../../motion/index';
  import { copyText } from '../data/clipboard';
  import IconButton from '../forms/IconButton.svelte';
  import { swap, unfold } from './motion.svelte';
  import type { SecretStringProps } from './types';

  let { masked, resolve, label = 'Secret', disabled = false }: SecretStringProps = $props();

  let full = $state<string | null>(null);
  let shown = $state(false);
  let busy = $state<'show' | 'copy' | null>(null);
  let copied = $state<'idle' | 'done' | 'failed'>('idle');
  let failed = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const name = $derived(label.toLowerCase());

  $effect(() => {
    void masked;
    full = null;
    shown = false;
    failed = false;
  });

  $effect(() => () => clearTimeout(timer));

  async function load(from: 'show' | 'copy'): Promise<string | null> {
    if (full) return full;
    const asked = masked;
    busy = from;
    failed = false;
    try {
      const text = await resolve();
      if (asked !== masked) return null;
      full = text;
      return text;
    } catch {
      failed = true;
      return null;
    } finally {
      busy = null;
    }
  }

  async function toggle() {
    if (shown) shown = false;
    else if (await load('show')) shown = true;
  }

  async function copy() {
    const text = await load('copy');
    if (!text) return;
    copied = (await copyText(text)) ? 'done' : 'failed';
    clearTimeout(timer);
    timer = setTimeout(() => (copied = 'idle'), copied === 'done' ? 1400 : 4000);
  }
</script>

<div class="secret ph-no-capture" data-field {@attach resize()}>
  <code class="value" aria-label={label} {@attach swap(() => shown)}
    >{shown && full ? full : masked}</code
  >
  <div class="tools">
    <IconButton
      size="sm"
      icon={shown ? EyeOff : Eye}
      label={shown ? `Hide ${name}` : `Show ${name}`}
      aria-pressed={shown}
      loading={busy === 'show'}
      disabled={disabled || busy !== null}
      onclick={toggle}
    />
    <IconButton
      size="sm"
      icon={copied === 'done' ? Check : copied === 'failed' ? X : Copy}
      label={copied === 'done' ? 'Copied' : copied === 'failed' ? 'Copy failed' : `Copy ${name}`}
      loading={busy === 'copy'}
      disabled={disabled || busy !== null}
      onclick={copy}
    />
  </div>
</div>
{#if failed}
  <p class="problem" role="alert" transition:unfold>The value didn't load. Try again.</p>
{/if}

<style>
  .secret {
    position: relative;
    --secret-pad: var(--space-1);
    display: flex;
    align-items: flex-start;
    gap: var(--gap-control);
    min-width: 0;
    padding: var(--secret-pad) var(--secret-pad) var(--secret-pad) var(--control-pad);
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--console-bg);
    box-shadow: inset 0 0 0 1px var(--console-edge);
  }
  .value {
    flex: 1 1 auto;
    min-width: 0;
    padding-block: var(--space-1);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: 1.25rem;
    color: var(--console-text);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
    user-select: all;
  }
  .tools {
    display: flex;
    flex-shrink: 0;
    gap: var(--space-1);
  }
  .secret:has(:focus-visible) {
    z-index: 1;
  }
  .problem {
    margin: 0;
    padding-top: var(--gap-hint);
    color: var(--status-error);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
</style>
