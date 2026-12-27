<script lang="ts">
  let { values, height = 14 }: { values: number[]; height?: number } = $props();

  const top = $derived(Math.max(...values, 1));
  const points = $derived(
    values
      .map((value, i) => `${(i / (values.length - 1)) * 100},${38 - (value / top) * 36}`)
      .join(' ')
  );
</script>

<svg viewBox="0 0 100 40" preserveAspectRatio="none" style:height="{height}px" aria-hidden="true">
  <polyline
    {points}
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linejoin="round"
    vector-effect="non-scaling-stroke"
  />
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    overflow: visible;
  }
</style>
