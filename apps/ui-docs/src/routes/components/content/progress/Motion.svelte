<script lang="ts">
  import { Progress } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const VALUES = [64, 88, 100, 12];
  const value = $derived(VALUES[turn % VALUES.length]);
</script>

<div class="w-full max-w-xs">
  <Progress
    label={value === 100 ? 'Backup uploaded' : 'Uploading backup'}
    {value}
    tone={value === 100 ? 'success' : 'neutral'}
    working={value < 100}
    showValue
  />
</div>
