<script lang="ts">
  import { Sparkline } from '@orchardlabs/ui';
  import { random } from '../samples';

  const next = random(9);
  let values = $state.raw(Array.from({ length: 24 }, () => 30 + next() * 40));

  $effect(() => {
    const timer = setInterval(() => (values = [...values.slice(1), 30 + next() * 40]), 1500);
    return () => clearInterval(timer);
  });
</script>

<div class="w-64">
  <Sparkline {values} height={32} tone="success" live label="Requests a second" />
</div>
