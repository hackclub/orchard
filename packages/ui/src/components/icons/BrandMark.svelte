<script lang="ts">
  import type { SVGAttributes } from 'svelte/elements';

  let {
    size = 24,
    strokeWidth = 2,
    children,
    ...rest
  }: SVGAttributes<SVGSVGElement> & { size?: number | string; strokeWidth?: number } = $props();
</script>

<svg
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-linecap="round"
  stroke-linejoin="round"
  {...rest}
  width={size}
  height={size}
  stroke-width={strokeWidth}>{@render children?.()}</svg
>
