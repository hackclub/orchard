<script lang="ts">
  import type { SkeletonProps } from '../../contracts';
  import './shape.css';
  import Bone from './Bone.svelte';
  import Bones from './Bones.svelte';
  import { tracing, type Trace } from './trace';

  let {
    width = '100%',
    height = undefined,
    rounded = 'var(--radius-control)',
    children = undefined,
    class: className = ''
  }: SkeletonProps = $props();

  const shape = $derived(
    /%|999|pill|mark|control|switch|strip/.test(rounded) ? 'round' : 'var(--corner)'
  );
  const radius = $derived(
    shape !== 'round' && /^var\(--radius-[\w-]+\)$/.test(rounded)
      ? `calc(${rounded} * var(--corner-scale))`
      : rounded
  );

  let traces = $state.raw<Trace[]>();
</script>

{#if children}
  <div
    class="shape {className}"
    aria-hidden="true"
    inert
    data-shape={traces ? 'traced' : ''}
    data-allow-clip
    {@attach tracing((found) => (traces = found))}
  >
    <div class="real">{@render children()}</div>
    <Bones {traces} />
  </div>
{:else}
  <Bone {width} {height} {radius} {shape} class={className} />
{/if}

<style>
  .shape {
    position: relative;
    min-width: 0;
  }
  .real {
    display: contents;
  }
</style>
