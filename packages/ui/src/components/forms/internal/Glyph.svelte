<script lang="ts">
  let { name, size = 14 }: { name: 'check' | 'chevrons' | 'cross'; size?: number } = $props();

  const PATHS = {
    check: ['M20 6 9 17l-5-5'],
    chevrons: ['m7 15 5 5 5-5', 'm7 9 5-5 5 5'],
    cross: ['M18 6 6 18', 'm6 6 12 12']
  };
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.75"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#each PATHS[name] as d (d)}<path {d} />{/each}
</svg>
