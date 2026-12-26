<script lang="ts" module>
  const PATHS = {
    check: 'M5 12.5l4.5 4.5L19 7.5',
    close: 'M6 6l12 12M18 6L6 18',
    search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20',
    updown: 'M8 9.5l4-4l4 4M8 14.5l4 4l4-4',
    trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2L17.5 7M10.25 11v5M13.75 11v5',
    warning: 'M12 4.5L3.5 19.5h17zM12 10v4M12 16.75v.01',
    error: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17zM12 8v4.5M12 16v.01',
    info: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17zM12 11.5V16M12 8v.01',
    project:
      'M3.5 7.5v10a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H12L10 5H5.5a2 2 0 0 0-2 2.5z',
    deployment: 'M12 3.5l8 4.5v8l-8 4.5L4 16V8zM4 8l8 4.5L20 8M12 12.5v8',
    database:
      'M12 4c4 0 7 1.2 7 2.75S16 9.5 12 9.5S5 8.3 5 6.75S8 4 12 4zM5 6.75v10.5C5 18.8 8 20 12 20s7-1.2 7-2.75V6.75M5 12c0 1.5 3 2.75 7 2.75S19 13.5 19 12',
    job: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2'
  } as const;

  export type GlyphName = keyof typeof PATHS;
</script>

<script lang="ts">
  let {
    name,
    size = 16,
    weight = 2
  }: { name: GlyphName; size?: number; weight?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={weight}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={PATHS[name]} />
</svg>

<style>
  svg {
    display: block;
    flex-shrink: 0;
  }
</style>
