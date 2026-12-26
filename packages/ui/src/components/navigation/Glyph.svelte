<script lang="ts" module>
  const PATHS = {
    'chevron-up': 'm18 15-6-6-6 6',
    'chevron-left': 'm15 18-6-6 6-6',
    'chevron-right': 'm9 18 6-6-6-6',
    'arrow-left': 'm12 19-7-7 7-7M19 12H5',
    'chevrons-up-down': 'm7 15 5 5 5-5M7 9l5-5 5 5',
    ellipsis: 'M12 12h.01M19 12h.01M5 12h.01',
    search: 'm21 21-4.34-4.34M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
    panel: 'M9 3v18M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z'
  };
</script>

<script lang="ts">
  let {
    name,
    size = 16,
    strokeWidth = 2
  }: { name: keyof typeof PATHS; size?: number; strokeWidth?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"><path d={PATHS[name]} /></svg
>

<style>
  svg {
    flex-shrink: 0;
  }
</style>
