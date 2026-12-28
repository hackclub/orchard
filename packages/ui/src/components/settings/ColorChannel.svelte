<script lang="ts">
  import { clamp } from '../../tokens/color';
  import Input from '../forms/Input.svelte';
  import type { Channel } from './color-space';

  let {
    channel,
    disabled = false,
    onpick
  }: { channel: Channel; disabled?: boolean; onpick: (value: number) => void } = $props();

  let draft = $state<string | null>(null);

  const shown = $derived(draft ?? String(Number(channel.value.toFixed(channel.digits))));

  function parse(text: string) {
    const typed = text
      .trim()
      .replace(',', '.')
      .replace(/[%°]$/, '');
    const n = Number(typed);
    return typed === '' || !Number.isFinite(n) ? null : clamp(n, 0, channel.max);
  }

  function type(event: Event & { currentTarget: HTMLInputElement }) {
    draft = event.currentTarget.value;
    const next = parse(draft);
    if (next !== null) onpick(next);
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
      draft = null;
      return;
    }
    const dir = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!dir) return;
    event.preventDefault();
    const by = channel.step * (event.shiftKey ? 10 : 1) * dir;
    const next = clamp((parse(shown) ?? channel.value) + by, 0, channel.max);
    draft = String(Number(next.toFixed(channel.digits)));
    onpick(next);
  }
</script>

<div class="channel">
  <Input
    size="sm"
    inputmode="decimal"
    autocomplete="off"
    label={channel.name}
    value={shown}
    error={draft !== null && parse(draft) === null}
    {disabled}
    oninput={type}
    onblur={() => (draft = null)}
    {onkeydown}
  />
  <span class="label" aria-hidden="true">{channel.label}</span>
</div>

<style>
  .channel {
    display: grid;
    gap: var(--gap-hint);
    min-width: 0;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .channel :global(input) {
    text-align: center;
  }
  .label {
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
</style>
