<script lang="ts">
  import { ColorField } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const value = $derived(['#4f6bed', '#2f7d4f', '#c4422f'][turn % 3]);
</script>

<div class="w-full max-w-72">
  <ColorField label="Accent" description="Buttons and links" {value} />
</div>
