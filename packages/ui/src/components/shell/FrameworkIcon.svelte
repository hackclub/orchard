<script lang="ts">
  import { Boxes, Globe } from 'lucide-svelte';
  import { frameworkPaths } from './frameworks';
  import type { FrameworkIconProps } from './types';

  let { framework, size = 16 }: FrameworkIconProps = $props();

  const path = $derived(framework ? frameworkPaths[framework] : undefined);
  const isStatic = $derived(framework === 'static' || framework === 'staticfile');
</script>

{#if path}
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    role="presentation"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
{:else if isStatic}
  <Globe {size} />
{:else}
  <Boxes {size} />
{/if}
