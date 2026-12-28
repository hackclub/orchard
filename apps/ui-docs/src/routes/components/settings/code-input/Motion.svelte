<script lang="ts">
  import { CodeInput } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const code = $derived(turn % 2 ? '482915' : '482');
</script>

<div class="w-full max-w-72"><CodeInput value={code} error={turn % 2 === 1} /></div>
