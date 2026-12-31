<script lang="ts">
  import { SegmentedControl } from '@orchardlabs/ui';

  let {
    token,
    label,
    choices
  }: { token: '--radius-palette' | '--radius-float'; label: string; choices: number[] } = $props();

  let picked = $state('current');

  const options = $derived([
    { value: 'current', label: 'Current' },
    ...choices.map((size) => ({ value: String(size), label: `${size}px` }))
  ]);

  $effect(() => {
    const root = document.documentElement;
    if (picked === 'current') root.style.removeProperty(token);
    else root.style.setProperty(token, `${Number(picked) / 16}rem`);
    return () => root.style.removeProperty(token);
  });
</script>

<div class="grid justify-items-center gap-2" data-corner-compare={token}>
  <span class="text-callout font-medium text-muted" id="corner-{token}">{label}</span>
  <SegmentedControl bind:value={picked} {options} {label} />
</div>
