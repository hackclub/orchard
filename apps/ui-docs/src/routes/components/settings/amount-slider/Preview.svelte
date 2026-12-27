<script lang="ts">
  import { AmountSlider } from '@orchardlabs/ui';

  const MB = 1024 ** 2;
  const stops = [128, 256, 512, 1024, 2048, 4096, 8192].map((n) => n * MB);
  const format = (n: number) =>
    n >= 1024 * MB ? `${Number((n / 1024 / MB).toFixed(1))} GB` : `${Math.round(n / MB)} MB`;
  const parse = (text: string) => {
    const [, amount, unit] = text.match(/^([\d.]+)\s*(mb|gb)?$/i) ?? [];
    if (!amount) return null;
    return Number(amount) * (unit?.toLowerCase() === 'gb' ? 1024 : 1) * MB;
  };

  let value = $state<number | null>(1024 * MB);
</script>

<div class="w-full max-w-72">
  <AmountSlider
    label="Memory"
    {stops}
    marks={[128 * MB, 1024 * MB, 4096 * MB]}
    {format}
    {parse}
    bind:value
    usage={300 * MB}
    limit={4096 * MB}
  />
</div>
