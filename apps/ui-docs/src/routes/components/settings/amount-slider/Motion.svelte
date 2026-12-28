<script lang="ts">
  import { AmountSlider } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const MB = 1024 ** 2;
  const stops = [128, 256, 512, 1024, 2048, 4096, 8192].map((n) => n * MB);
  const format = (n: number) => (n >= 1024 * MB ? `${n / 1024 / MB} GB` : `${n / MB} MB`);
  const value = $derived([1024, 4096, 256][turn % 3] * MB);
</script>

<div class="w-full max-w-72">
  <AmountSlider
    label="Memory"
    {stops}
    marks={[128 * MB, 1024 * MB, 4096 * MB]}
    {format}
    parse={() => null}
    {value}
    usage={300 * MB}
    limit={4096 * MB}
  />
</div>
